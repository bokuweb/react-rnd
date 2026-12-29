import { expect, test, type Locator, type Page } from "@playwright/test";
import { build } from "esbuild";
import * as fc from "fast-check";
import { resolve } from "node:path";
import type { FixtureOptions } from "./rnd-fixture";

const fixtureUrl = "http://react-rnd.test/";
let fixtureScript: string;
let pageErrors: Error[] = [];

test.beforeAll(async () => {
  const result = await build({
    entryPoints: [resolve(__dirname, "rnd-fixture.tsx")],
    bundle: true,
    write: false,
    define: { "process.env.NODE_ENV": '"production"' },
  });
  fixtureScript = result.outputFiles[0].text;
});

test.beforeEach(async ({ page }) => {
  pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error));
  await page.route(fixtureUrl, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<!doctype html><div id="root"></div><script src="/fixture.js"></script>',
    }),
  );
  await page.route(fixtureUrl + "fixture.js", (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: fixtureScript,
    }),
  );
  await page.goto(fixtureUrl);
});

test.afterEach(() => {
  expect(pageErrors).toEqual([]);
});

async function mount(page: Page, options: FixtureOptions = {}) {
  await page.evaluate((props) => window.mountRnd(props), options);
  return page.getByTestId("rnd");
}

async function move(target: Locator, dx: number, dy: number, steps = 1) {
  const box = await target.boundingBox();
  if (!box) throw new Error("Expected an interaction target");
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const { mouse } = target.page();
  await mouse.move(x, y);
  await mouse.down();
  await mouse.move(x + dx, y + dy, { steps });
  await mouse.up();
}

async function dragToViewportCorner(handle: Locator) {
  const { mouse } = handle.page();
  await handle.hover();
  await mouse.down();
  await mouse.move(12, 12);
  await mouse.move(8, 8);
  await mouse.up();
}

async function expectPosition(rnd: Locator, x: number, y: number) {
  await expect(rnd).toHaveCSS("transform", `matrix(1, 0, 0, 1, ${x}, ${y})`);
}

test("drags from its default position in a browser without a process global", async ({ page }) => {
  const rnd = await mount(page);
  expect(await page.evaluate(() => typeof Reflect.get(window, "process"))).toBe("undefined");
  await expectPosition(rnd, 30, 40);
  await move(rnd.locator(".drag-handle"), 45, 25);
  await expectPosition(rnd, 75, 65);
  expect(await page.evaluate(() => window.rndEvents)).toEqual([
    { name: "dragStart" },
    { name: "drag", x: 75, y: 65, deltaX: 45, deltaY: 25 },
    { name: "dragStop", x: 75, y: 65 },
  ]);
});

test("applies a mixed-unit drag offset to imperative moves and reports the rendered position", async ({ page }) => {
  const rnd = await mount(page, { dragPositionOffset: { x: "50%", y: 12 } });
  await expectPosition(rnd, 30, 40);
  await page.evaluate(() => window.rnd!.updatePosition({ x: 80, y: 60 }));
  await expectPosition(rnd, 130, 72);
  await move(rnd.locator(".drag-handle"), 45, 25);
  await expectPosition(rnd, 175, 97);
  expect(await page.evaluate(() => window.rndEvents.slice(1))).toEqual([
    { name: "drag", x: 175, y: 97, deltaX: 45, deltaY: 25 },
    { name: "dragStop", x: 175, y: 97 },
  ]);
});

test("returns to the controlled position when the caller discards a drag", async ({ page }) => {
  const rnd = await mount(page, { controlled: true, preventDragCommit: true });
  const handle = rnd.locator(".drag-handle");
  await handle.hover();
  const box = (await handle.boundingBox())!;
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 45, box.y + box.height / 2 + 25);
  await expectPosition(rnd, 75, 65);
  await page.mouse.up();

  await expectPosition(rnd, 30, 40);
  expect(await page.evaluate(() => window.rndEvents.at(-1))).toEqual({ name: "dragStop", x: 75, y: 65 });
});

test("releases the selection lock when unmounted during a drag", async ({ page }) => {
  const rnd = await mount(page, { enableUserSelectHack: true });
  await rnd.locator(".drag-handle").hover();
  await page.mouse.down();
  await expect(page.locator("body")).toHaveClass(/react-draggable-transparent-selection/);

  await page.evaluate(() => window.unmountRnd());
  await expect(rnd).toHaveCount(0);
  await expect(page.locator("body")).not.toHaveClass(/react-draggable-transparent-selection/);
  await page.mouse.move(200, 180);
  await page.mouse.up();
  expect(await page.evaluate(() => window.rndEvents)).toEqual([{ name: "dragStart" }]);

  await mount(page);
  await move(rnd.locator(".drag-handle"), 45, 25);
  await expectPosition(rnd, 75, 65);
});

test("honors allowAnyClick for middle-button drags", async ({ page }) => {
  const rnd = await mount(page);
  const handle = rnd.locator(".drag-handle");

  async function dragWithMiddleButton() {
    await handle.hover();
    const box = (await handle.boundingBox())!;
    await page.mouse.down({ button: "middle" });
    await page.mouse.move(box.x + box.width / 2 + 45, box.y + box.height / 2 + 25);
    await page.mouse.up({ button: "middle" });
  }

  await dragWithMiddleButton();
  await expectPosition(rnd, 30, 40);
  expect(await page.evaluate(() => window.rndEvents)).toEqual([]);

  await mount(page, { allowAnyClick: true });
  await dragWithMiddleButton();
  await expectPosition(rnd, 75, 65);
});

for (const [axis, x, y, deltaX, deltaY] of [
  ["x", 75, 40, 45, 0],
  ["y", 30, 65, 0, 25],
] as const) {
  test(`limits rendered position and callbacks to the ${axis} axis`, async ({ page }) => {
    const rnd = await mount(page, { dragAxis: axis });
    await move(rnd.locator(".drag-handle"), 45, 25);
    await expectPosition(rnd, x, y);
    expect(await page.evaluate(() => window.rndEvents.slice(1))).toEqual([
      { name: "drag", x, y, deltaX, deltaY },
      { name: "dragStop", x, y },
    ]);
  });
}

test("keeps generated mouse drags consistent with axes, grids, and scale", async ({ page }) => {
  const expectCase = expect.configure({ timeout: 1_000 });
  const signedDistance = fc
    .tuple(fc.boolean(), fc.integer({ min: 6, max: 24 }))
    .map(([negative, halfDistance]) => (negative ? -2 : 2) * halfDistance);
  const gridStep = fc.integer({ min: 2, max: 12 });
  const geometry = fc.oneof(
    fc.constantFrom(0.5, 1, 1.5, 2).map((scale) => ({ scale, dragGrid: undefined })),
    fc.tuple(gridStep, gridStep).map((dragGrid) => ({ scale: 1, dragGrid })),
  );

  await fc.assert(
    fc.asyncProperty(
      fc.record({
        axis: fc.constantFrom("both" as const, "x" as const, "y" as const),
        dx: signedDistance,
        dy: signedDistance,
        geometry,
      }),
      async ({ axis, dx, dy, geometry: { scale, dragGrid } }) => {
        await page.evaluate(() => {
          window.unmountRnd();
          window.rndEvents.length = 0;
        });
        const rnd = await mount(page, { dragAxis: axis, scale, dragGrid, enableResizing: false });
        const handle = rnd.locator(".drag-handle");
        const box = await handle.boundingBox();
        if (!box) throw new Error("Expected a drag handle");
        const startX = box.x + box.width / 2;
        const startY = box.y + box.height / 2;
        const [gridX, gridY] = dragGrid ?? [1, 1];
        const deltaX = axis === "y" ? 0 : Math.round(dx / gridX) * gridX;
        const deltaY = axis === "x" ? 0 : Math.round(dy / gridY) * gridY;
        const x = 30 + deltaX;
        const y = 40 + deltaY;
        const transform = `matrix(1, 0, 0, 1, ${x}, ${y})`;

        await page.mouse.move(startX, startY);
        await page.mouse.down();
        try {
          await page.mouse.move(startX + dx * scale, startY + dy * scale);
          await expectCase(rnd).toHaveCSS("transform", transform);
        } finally {
          await page.mouse.up();
        }

        await expectCase.poll(() => page.evaluate(() => window.rndEvents)).toEqual([
          { name: "dragStart" },
          { name: "drag", x, y, deltaX, deltaY },
          { name: "dragStop", x, y },
        ]);
        await expectCase(rnd).toHaveCSS("transform", transform);
      },
    ),
    { seed: 1007, numRuns: 24 },
  );
});

for (const disableDragging of [false, true]) {
  test(`calls onMouseUp when dragging is ${disableDragging ? "disabled" : "enabled"}`, async ({ page }) => {
    const rnd = await mount(page, { disableDragging, recordMouseUp: true });
    await rnd.getByRole("button").click();
    expect(await page.evaluate(() => window.rndEvents.filter((event) => event.name === "mouseup"))).toEqual([
      { name: "mouseup", button: 0 },
    ]);
  });
}

test.describe("touch dragging and nested drag cancellation", () => {
  test.use({ hasTouch: true });

  async function moveByTouch(
    target: Locator,
    offsets: ReadonlyArray<{ x: number; y: number }>,
    { afterMove, modifiers }: { afterMove?: (index: number) => Promise<void>; modifiers?: number } = {},
  ) {
    const box = await target.boundingBox();
    if (!box) throw new Error("Expected a touch interaction target");
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    const page = target.page();
    const session = await page.context().newCDPSession(page);
    try {
      await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }], modifiers });
      try {
        for (const [index, offset] of offsets.entries()) {
          await session.send("Input.dispatchTouchEvent", {
            type: "touchMove",
            touchPoints: [{ x: x + offset.x, y: y + offset.y }],
            modifiers,
          });
          if (afterMove) await afterMove(index);
        }
      } finally {
        await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [], modifiers });
      }
    } finally {
      await session.detach();
    }
  }

  test("keeps a touch drag active when the mouse returns after a release in an iframe", async ({ browserName, page }) => {
    test.skip(browserName !== "chromium", "Native touch dragging uses Chromium CDP");
    const rnd = await mount(page, { dragAxis: "y", enableResizing: false });
    const frame = await mountMouseReleaseFrame(page);
    const handle = rnd.locator(".drag-handle");
    const box = (await handle.boundingBox())!;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y + 20);
    await expectPosition(rnd, 30, 60);
    await page.mouse.move(428, y + 20);
    await page.mouse.up();
    await expect(frame).toHaveAttribute("data-released", "true");

    const session = await page.context().newCDPSession(page);
    try {
      await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y: y + 20 }] });
      try {
        await expect.poll(() => page.evaluate(() => window.rndEvents.filter(({ name }) => name === "dragStart"))).toHaveLength(2);
        await page.mouse.move(18, 18);
        await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y + 55 }] });
        await expectPosition(rnd, 30, 95);
      } finally {
        await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      }
    } finally {
      await session.detach();
    }
    expect(await page.evaluate(() => window.rndEvents.filter(({ name }) => name === "dragStop"))).toEqual([
      { name: "dragStop", x: 30, y: 95 },
    ]);
  });

  test("leaves the tile in place during a Control-modified touch drag by default", async ({ browserName, page }) => {
    test.skip(browserName !== "chromium", "Native touch dragging uses Chromium CDP");
    const rnd = await mount(page, { enableResizing: false });
    const handle = rnd.locator(".drag-handle");
    const controlModifier = 2;

    await moveByTouch(handle, [{ x: 40, y: 30 }], { modifiers: controlModifier });
    await expectPosition(rnd, 30, 40);
    expect(await page.evaluate(() => window.rndEvents)).toEqual([]);

    await moveByTouch(handle, [{ x: 40, y: 30 }]);
    await expectPosition(rnd, 70, 70);
  });

  for (const input of ["mouse", "touch"] as const) {
    test(`moves only the draggable on which a ${input} drag starts`, async ({ browserName, page }) => {
      test.skip(input === "touch" && browserName !== "chromium", "Native touch dragging uses Chromium CDP");
      const outer = await mount(page, {
        cancel: ".nested-tile",
        controlled: true,
        nestedDrag: true,
        enableResizing: false,
      });
      const inner = page.getByTestId("nested-rnd");
      const drag = input === "touch"
        ? (target: Locator, x: number, y: number) => moveByTouch(target, [{ x, y }])
        : move;

      await drag(inner, 40, 30);
      await expectPosition(outer, 30, 40);
      await expectPosition(inner, 60, 62);
      expect(await page.evaluate(() => window.rndEvents)).toEqual([]);

      await drag(outer.locator(".drag-handle"), 40, 30);
      await expectPosition(outer, 70, 70);
      await expectPosition(inner, 60, 62);
    });
  }

  test("keeps the controlled parent in place when a child stops a touch drag", async ({ browserName, page }) => {
    test.skip(browserName !== "chromium", "Native touch dragging uses Chromium CDP");
    const outer = await mount(page, {
      controlled: true,
      nestedDrag: true,
      stopNestedDragFromMove: 1,
      enableResizing: false,
    });
    const inner = page.getByTestId("nested-rnd");

    await moveByTouch(inner, [{ x: 40, y: 30 }], {
      afterMove: async () => {
        await expectPosition(inner, 60, 62);
        await expectPosition(outer, 30, 40);
      },
    });
    await expectPosition(outer, 30, 40);
    await expectPosition(inner, 60, 62);

    await moveByTouch(outer.locator(".drag-handle"), [{ x: 40, y: 30 }]);
    await expectPosition(outer, 70, 70);
  });

  test("lets both draggables respond to a touch drag that propagates", async ({ browserName, page }) => {
    test.skip(browserName !== "chromium", "Native touch dragging uses Chromium CDP");
    const outer = await mount(page, { controlled: true, nestedDrag: true, enableResizing: false });
    const inner = page.getByTestId("nested-rnd");

    await moveByTouch(inner, [{ x: 40, y: 30 }]);
    await expectPosition(outer, 70, 70);
    await expectPosition(inner, 60, 62);
  });

  for (const [label, stopNestedDragFromMove] of [
    ["blocks both moves", 1],
    ["blocks the final move", 2],
    ["allows both moves", undefined],
  ] as const) {
    test(`preserves the last delivered touch position when a child ${label}`, async ({ browserName, page }) => {
      test.skip(browserName !== "chromium", "Native touch dragging uses Chromium CDP");
      const distance = fc.oneof(fc.integer({ min: -32, max: -16 }), fc.integer({ min: 16, max: 32 }));
      const delta = fc.record({ x: distance, y: distance });

      await fc.assert(fc.asyncProperty(delta, delta, async (first, second) => {
        await page.evaluate(() => {
          window.unmountRnd();
          window.rndEvents = [];
        });
        const outer = await mount(page, {
          controlled: true,
          nestedDrag: true,
          stopNestedDragFromMove,
          enableResizing: false,
        });
        const offsets = [first, { x: first.x + second.x, y: first.y + second.y }];
        let expected = { x: 30, y: 40 };

        await moveByTouch(page.getByTestId("nested-rnd"), offsets, {
          afterMove: async (index) => {
            const moveNumber = index + 1;
            await expect.poll(() => page.evaluate(() => window.nestedDragMoveCount)).toBe(moveNumber);
            if (stopNestedDragFromMove === undefined || moveNumber < stopNestedDragFromMove) {
              const offset = offsets[index];
              expected = { x: 30 + offset.x, y: 40 + offset.y };
            }
            await expectPosition(outer, expected.x, expected.y);
          },
        });

        await expect.poll(() => page.evaluate(() => window.rndEvents.at(-1)?.name)).toBe("dragStop");
        const stopped = await page.evaluate(() => window.rndEvents.filter(({ name }) => name === "dragStop"));
        expect(stopped).toEqual([{ name: "dragStop", ...expected }]);
        await expectPosition(outer, expected.x, expected.y);
      }), { seed: 981, numRuns: 8 });
    });
  }
});

for (const [axis, resizeHandle, x, y] of [
  ["x", ".resize-left", 70, 40],
  ["y", ".resize-top", 30, 80],
] as const) {
  test(`keeps the blocked ${axis === "x" ? "y" : "x"} position when resizing after a drag`, async ({ page }) => {
    const rnd = await mount(page, {
      dragAxis: axis,
      bounds: "parent",
      dragGrid: [20, 20],
      resizeGrid: [20, 20],
    });

    await move(rnd.locator(".drag-handle"), 40, 40);
    await expectPosition(rnd, x, y);
    await rnd.locator(resizeHandle).hover();
    await page.mouse.down();
    await expectPosition(rnd, x, y);
    await page.mouse.up();
  });
}

for (const [target, selector] of [
  ["the parent", "#boundary"],
  ["Rnd", '[data-testid="rnd"]'],
] as const) {
  test(`keeps the initial position when ${target} is hidden at mount`, async ({ page }) => {
    const hiddenStyle = await page.addStyleTag({ content: `${selector} { display: none !important; }` });
    const rnd = await mount(page);
    await expect(rnd).toBeHidden();

    await hiddenStyle.evaluate((style) => style.remove());

    await expect(rnd).toBeVisible();
    await expectPosition(rnd, 30, 40);
  });
}

test("keeps the visible initial position relative to a bordered parent", async ({ page }) => {
  await page.addStyleTag({ content: "#boundary { border: 10px solid; }" });
  const rnd = await mount(page);

  const position = await rnd.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    const parent = element.parentElement!.getBoundingClientRect();
    return { x: rect.left - parent.left, y: rect.top - parent.top };
  });
  expect(position).toEqual({ x: 30, y: 40 });
});

test("keeps controlled positions in unscaled units inside a bordered parent", async ({ page }) => {
  await page.addStyleTag({ content: "#boundary { border: 10px solid; }" });
  const rnd = await mount(page, { controlled: true, scale: 0.5, bounds: "parent" });
  const { x, y } = (await page.locator("#boundary").boundingBox())!;

  expect(await rnd.boundingBox()).toMatchObject({ x: x + 15, y: y + 20 });
  await dragToViewportCorner(rnd.locator(".drag-handle"));
  expect(await page.evaluate(() => window.rndEvents.at(-1))).toEqual({ name: "dragStop", x: 10, y: 10 });
});

test("snaps drag movement to the configured grid", async ({ page }) => {
  const rnd = await mount(page, { dragGrid: [20, 15] });
  await move(rnd.locator(".drag-handle"), 29, 38);
  await expectPosition(rnd, 50, 85);
});

async function mountMouseReleaseFrame(page: Page) {
  await page.evaluate(() => {
    const frame = document.createElement("iframe");
    frame.title = "Release target";
    frame.style.cssText = "position: absolute; left: 384px; top: 32px; width: 160px; height: 160px; z-index: 1;";
    frame.srcdoc = "<p>Release here</p>";
    frame.onload = () => {
      frame.contentDocument!.addEventListener("mouseup", () => {
        frame.dataset.released = "true";
      }, { once: true, capture: true });
    };
    document.body.appendChild(frame);
  });
  const frame = page.locator('iframe[title="Release target"]');
  await expect(frame.contentFrame().getByText("Release here")).toBeVisible();
  return frame;
}

for (const vetoDragStop of [false, true]) {
  test(`ends a mouse drag after release in an iframe when onDragStop ${vetoDragStop ? "returns false" : "allows it"}`, async ({ page }) => {
    const rnd = await mount(page, {
      enableResizing: false,
      enableUserSelectHack: true,
      recordDragStopDelta: true,
      vetoDragStop,
    });
    const frame = await mountMouseReleaseFrame(page);

    const handle = rnd.locator(".drag-handle");
    const box = (await handle.boundingBox())!;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 40, y + 20);
    await expectPosition(rnd, 70, 60);
    await page.mouse.move(428, y + 20);
    await page.evaluate(() => new Promise(requestAnimationFrame));
    await page.mouse.up();
    await expect(frame).toHaveAttribute("data-released", "true");

    const moves = await page.evaluate(() => window.rndEvents.filter(({ name }) => name === "drag"));
    const { x: lastX, y: lastY } = moves.at(-1)!;
    await page.mouse.move(x + 80, y + 35);
    await page.mouse.move(x + 90, y + 45);
    await expectPosition(rnd, lastX!, lastY!);
    expect(await page.evaluate(() => window.rndEvents)).toEqual([
      { name: "dragStart" },
      ...moves,
      { name: "dragStop", x: lastX, y: lastY, deltaX: 0, deltaY: 0 },
    ]);
    await expect(rnd).not.toHaveClass(/react-draggable-dragging/);
    await expect(page.locator("body")).not.toHaveClass(/react-draggable-transparent-selection/);

    await frame.evaluate((element) => element.remove());
    await move(handle, 15, 10);
    await expectPosition(rnd, lastX! + 15, lastY! + 10);
  });
}

test("continues a drag when onDragStop vetoes a normal mouse release", async ({ page }) => {
  const rnd = await mount(page, { dragAxis: "y", enableResizing: false, vetoDragStop: true });
  const handle = rnd.locator(".drag-handle");
  const box = (await handle.boundingBox())!;
  await move(handle, 220, 20);
  await expectPosition(rnd, 30, 60);
  const stops = [{ name: "dragStop", x: 30, y: 60 }];
  expect(await page.evaluate(() => window.rndEvents.filter(({ name }) => name === "dragStop"))).toEqual(stops);

  await page.mouse.move(box.x + box.width / 2 + 220, box.y + box.height / 2 + 30);
  await expectPosition(rnd, 30, 70);
  expect(await page.evaluate(() => window.rndEvents.filter(({ name }) => name === "dragStop"))).toEqual(stops);
});

test("reports a zero stop delta when the pointer is released without moving", async ({ page }) => {
  const rnd = await mount(page, { controlled: true, recordDragStopDelta: true });
  const handle = rnd.locator(".drag-handle");
  const box = (await handle.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;

  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 40, y + 20);
  await expectPosition(rnd, 70, 60);
  await page.mouse.up();

  const stopped = await page.evaluate(() => window.rndEvents.filter(({ name }) => name === "dragStop"));
  expect(stopped).toEqual([{ name: "dragStop", x: 70, y: 60, deltaX: 0, deltaY: 0 }]);
});

for (const [axis, deltaY] of [["both", -4], ["x", 0]] as const) {
  test(`reports release movement since the last drag event for the ${axis} axis option`, async ({ page }) => {
    const rnd = await mount(page, { controlled: true, dragAxis: axis, recordDragStopDelta: true });
    const handle = rnd.locator(".drag-handle");
    const box = (await handle.boundingBox())!;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    const dragY = axis === "x" ? 40 : 60;

    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 40, y + 20);
    await expectPosition(rnd, 70, dragY);

    await handle.dispatchEvent("mouseup", { button: 0, clientX: x + 48, clientY: y + 16 });
    await page.mouse.up();

    const stopped = await page.evaluate(() => window.rndEvents.filter(({ name }) => name === "dragStop"));
    expect(stopped).toEqual([{ name: "dragStop", x: 78, y: dragY + deltaY, deltaX: 8, deltaY }]);
    await expectPosition(rnd, 78, dragY + deltaY);
  });
}

test("reports the snapped position when a controlled drag stops off grid", async ({ page }) => {
  const rnd = await mount(page, { controlled: true, dragGrid: [50, 50], recordDragStopDelta: true });
  const handle = rnd.locator(".drag-handle");
  const box = (await handle.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;

  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 52, y + 16);
  await expectPosition(rnd, 80, 40);

  await handle.dispatchEvent("mouseup", { button: 0, clientX: x + 58, clientY: y + 18 });
  await page.mouse.up();

  await expectPosition(rnd, 80, 40);
  expect(await page.evaluate(() => window.rndEvents.filter(({ name }) => name === "dragStop"))).toEqual([
    { name: "dragStop", x: 80, y: 40, deltaX: 0, deltaY: 0 },
  ]);
});

for (const [axis, grid, dx, dy] of [
  ["x", [20, 0], 60, 0],
  ["y", [0, 20], 0, 60],
] as const) {
  test(`continues snapping along ${axis} with a zero grid step on the blocked axis`, async ({ page }) => {
    const rnd = await mount(page, { dragAxis: axis, dragGrid: [...grid] });
    const handle = rnd.locator(".drag-handle");
    const box = (await handle.boundingBox())!;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    try {
      for (const step of [1, 2, 3]) {
        const offsetX = dx * step / 3;
        const offsetY = dy * step / 3;
        await page.mouse.move(x + offsetX, y + offsetY);
        await expectPosition(rnd, 30 + offsetX, 40 + offsetY);
      }
    } finally {
      await page.mouse.up();
    }
    await expectPosition(rnd, 30 + dx, 40 + dy);
  });
}

for (const bounds of ["parent", "#boundary"]) {
  test(`clamps dragging to ${bounds} on both edges`, async ({ page }) => {
    const rnd = await mount(page, { bounds });
    const handle = rnd.locator(".drag-handle");
    await move(handle, 350, 280);
    await expectPosition(rnd, 220, 180);
    await dragToViewportCorner(handle);
    await expectPosition(rnd, 0, 0);
  });
}

for (const scale of [0.5, 1.5]) {
  test(`clamps dragging to an inset selector at scale ${scale}`, async ({ page }) => {
    const rnd = await mount(page, { bounds: "#limit", scale });
    await page.locator("#boundary").evaluate((parent) => {
      parent.style.margin = "64px";
      parent.style.border = "10px solid";
      const limit = document.createElement("div");
      limit.id = "limit";
      limit.style.cssText = "position:absolute;top:30px;left:20px;width:230px;height:200px;pointer-events:none";
      parent.append(limit);
    });

    const limit = (await page.locator("#limit").boundingBox())!;
    const handle = rnd.locator(".drag-handle");
    await move(handle, 250, 250);
    const bottomRight = (await rnd.boundingBox())!;
    await dragToViewportCorner(handle);
    const topLeft = (await rnd.boundingBox())!;

    expect({
      left: topLeft.x - limit.x,
      top: topLeft.y - limit.y,
      right: bottomRight.x + bottomRight.width - limit.x - limit.width,
      bottom: bottomRight.y + bottomRight.height - limit.y - limit.height,
    }).toEqual({ left: 0, top: 0, right: 0, bottom: 0 });
  });
}

for (const [boundary, options, right] of [
  ["parent", { bounds: "parent" }, 320],
  ["selector", { bounds: "#boundary" }, 320],
  ["element", { frameBoundsElement: true }, 400],
  ["window", { bounds: "window" }, 400],
  ["body", { bounds: "body" }, 400],
] as const) {
  test(`uses the portal document for ${boundary} drag and resize bounds`, async ({ page }) => {
    await page.evaluate((fixtureOptions) => {
      const frame = document.createElement("iframe");
      frame.style.cssText = "display: block; width: 400px; height: 320px; border: none";
      document.body.appendChild(frame);
      frame.contentDocument!.body.style.margin = "0";
      window.mountRnd(fixtureOptions, frame);
    }, options);

    const rnd = page.frameLocator("iframe").getByTestId("rnd");
    await move(rnd.locator(".resize-right"), 272, 0);
    await expect(rnd).toHaveCSS("width", `${right - 30}px`);
    await page.evaluate(() => window.rnd!.updateSize({ width: 100, height: 80 }));
    await expect(rnd).toHaveCSS("width", "100px");
    await move(rnd.locator(".drag-handle"), 315, 0);
    await expectPosition(rnd, right - 100, 40);
  });
}

type BoundedParentLayout = { scale: number; borders: [number, number, number, number] };

const boundedParentLayout: fc.Arbitrary<BoundedParentLayout> = fc.record({
  scale: fc.constantFrom(0.5, 1, 1.5, 2),
  borders: fc.tuple(
    fc.integer({ min: 0, max: 16 }),
    fc.integer({ min: 0, max: 16 }),
    fc.integer({ min: 0, max: 16 }),
    fc.integer({ min: 0, max: 16 }),
  ),
});

async function mountBoundedRnd(page: Page, { scale, borders }: BoundedParentLayout) {
  await page.evaluate(() => window.unmountRnd());
  const rnd = await mount(page, { bounds: "parent", scale });
  const edges = await page.locator("#boundary").evaluate((parent, { scale, borders }) => {
    parent.style.margin = "140px";
    parent.style.borderStyle = "solid";
    parent.style.borderWidth = borders.map((value) => `${value}px`).join(" ");
    const rect = parent.getBoundingClientRect();
    const left = rect.left + parent.clientLeft * scale;
    const top = rect.top + parent.clientTop * scale;
    return { left, top, right: left + parent.clientWidth * scale, bottom: top + parent.clientHeight * scale };
  }, { scale, borders });
  return { rnd, edges };
}

function boundingEdges(rnd: Locator) {
  return rnd.evaluate((node) => {
    const { left, top, right, bottom } = node.getBoundingClientRect();
    return { left, top, right, bottom };
  });
}

test("keeps generated drag gestures within the content edges of the parent", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 980 });
  const expectCase = expect.configure({ timeout: 1_000 });

  await fc.assert(fc.asyncProperty(boundedParentLayout, fc.boolean(), async (layout, reverse) => {
    const { rnd, edges } = await mountBoundedRnd(page, layout);
    const corners = [
      { x: 12, y: 12, horizontal: "left", vertical: "top" },
      { x: 1200, y: 900, horizontal: "right", vertical: "bottom" },
    ] as const;
    const targets = reverse ? [corners[1], corners[0]] : corners;
    await rnd.locator(".drag-handle").hover();
    await page.mouse.down();
    try {
      for (const { x, y, horizontal, vertical } of targets) {
        await page.mouse.move(x, y);
        await expectCase.poll(async () => {
          const tile = await boundingEdges(rnd);
          return Math.max(Math.abs(tile[horizontal] - edges[horizontal]), Math.abs(tile[vertical] - edges[vertical]));
        }).toBeLessThan(0.5);
      }
    } finally {
      await page.mouse.up();
    }
    const { horizontal, vertical } = targets[1];
    const final = await boundingEdges(rnd);
    expectCase(final[horizontal]).toBeCloseTo(edges[horizontal], 0);
    expectCase(final[vertical]).toBeCloseTo(edges[vertical], 0);
  }), { seed: 706, numRuns: 16 });
});

test("keeps generated resizes bounded and holds the other edges in place", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 980 });
  const expectCase = expect.configure({ timeout: 1_000 });

  await fc.assert(fc.asyncProperty(
    boundedParentLayout,
    fc.constantFrom("left", "right", "top", "bottom"),
    async (layout, direction) => {
      const { rnd, edges } = await mountBoundedRnd(page, layout);
      const before = await boundingEdges(rnd);
      const handle = rnd.locator(`.resize-${direction}`);
      const box = (await handle.boundingBox())!;
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;
      const target = {
        left: [12, y],
        right: [1200, y],
        top: [x, 12],
        bottom: [x, 900],
      } as const;
      await page.mouse.move(x, y);
      await page.mouse.down();
      try {
        const [targetX, targetY] = target[direction];
        await page.mouse.move(targetX, targetY);
        await expectCase.poll(async () => (await boundingEdges(rnd))[direction])
          .toBeCloseTo(edges[direction], 0);
      } finally {
        await page.mouse.up();
      }
      const after = await boundingEdges(rnd);
      expectCase(after[direction]).toBeCloseTo(edges[direction], 0);
      for (const edge of ["left", "right", "top", "bottom"] as const) {
        if (edge !== direction) expectCase(after[edge]).toBeCloseTo(before[edge], 0);
      }
    },
  ), { seed: 765, numRuns: 16 });
});

for (const scale of [1, 1.5]) {
  test(`keeps the dragged box inside a bordered parent at scale ${scale}`, async ({ page }) => {
    const rnd = await mount(page, { bounds: "parent", scale });
    const boundary = page.locator("#boundary");
    await boundary.evaluate((node) => {
      node.style.border = "10px solid";
    });
    const { x, y } = (await boundary.boundingBox())!;
    const handle = rnd.locator(".drag-handle");

    await move(handle, 350, 280);
    expect(await rnd.boundingBox()).toMatchObject({
      x: x + 230 * scale,
      y: y + 190 * scale,
      width: 100 * scale,
      height: 80 * scale,
    });
    await dragToViewportCorner(handle);
    expect(await rnd.boundingBox()).toMatchObject({
      x: x + 10 * scale,
      y: y + 10 * scale,
      width: 100 * scale,
      height: 80 * scale,
    });
  });

  test(`keeps the resized box inside a bordered parent at scale ${scale}`, async ({ page }) => {
    const rnd = await mount(page, { bounds: "parent", scale });
    await page.locator("#boundary").evaluate((node) => {
      node.style.border = "10px solid";
    });
    await move(rnd.locator(".resize-right"), 310, 0);
    await expect(rnd).toHaveCSS("width", "290px");
  });
}

test("does not extend a scrollable parent when dragging a bounded box to its edge", async ({ page }) => {
  const rnd = await mount(page, { bounds: "parent", useDefaultResizeHandles: true });
  const boundary = page.locator("#boundary");
  await boundary.evaluate((node) => {
    node.style.border = "10px solid";
    node.style.overflow = "auto";
  });

  await move(rnd.locator(".drag-handle"), 350, 280);
  await expectPosition(rnd, 220, 180);
  const { scrollWidth, scrollHeight, clientWidth, clientHeight } = await boundary.evaluate((node) => ({
    scrollWidth: node.scrollWidth,
    scrollHeight: node.scrollHeight,
    clientWidth: node.clientWidth,
    clientHeight: node.clientHeight,
  }));
  expect([scrollWidth, scrollHeight]).toEqual([clientWidth, clientHeight]);
});

test("keeps the outer half of the default resize handle interactive", async ({ page }) => {
  const rnd = await mount(page, { bounds: "parent", useDefaultResizeHandles: true });
  const box = await rnd.boundingBox();
  if (!box) throw new Error("Expected an interaction target");

  const x = box.x + box.width + 3;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  try {
    await page.mouse.move(x + 30, y);
    await expect(rnd).toHaveCSS("width", "130px");
  } finally {
    await page.mouse.up();
  }
});

for (const scale of [1, 1.5]) {
  test(`keeps window drag bounds in the viewport after scrolling at scale ${scale}`, async ({ page }) => {
    await page.setViewportSize({ width: 640, height: 480 });
    const rnd = await mount(page, { bounds: "window", scale });
    await page.evaluate(() => {
      document.body.style.cssText = "width: 1800px; height: 1600px";
      const boundary = document.getElementById("boundary")!;
      boundary.style.marginLeft = "500px";
      boundary.style.marginTop = "400px";
      window.scrollTo(300, 300);
    });
    await expect.poll(() => page.evaluate(() => [window.scrollX, window.scrollY])).toEqual([300, 300]);

    const first = (await rnd.boundingBox())!;
    await move(rnd, 30 - first.x - first.width / 2, 30 - first.y - first.height / 2);
    const topLeft = (await rnd.boundingBox())!;
    expect(topLeft.x).toBeCloseTo(0);
    expect(topLeft.y).toBeCloseTo(0);

    await move(rnd, 610 - topLeft.x - topLeft.width / 2, 450 - topLeft.y - topLeft.height / 2);
    const bottomRight = (await rnd.boundingBox())!;
    expect(bottomRight.x + bottomRight.width).toBeCloseTo(640);
    expect(bottomRight.y + bottomRight.height).toBeCloseTo(480);
  });
}

test("accounts for a scaled parent when dragging", async ({ page }) => {
  const rnd = await mount(page, { scale: 1.5 });
  await move(rnd.locator(".drag-handle"), 60, 45);
  await expectPosition(rnd, 70, 70);
});

test("honors the drag handle and cancel selectors", async ({ page }) => {
  const rnd = await mount(page, { dragHandleClassName: "drag-handle", cancel: ".cancel" });
  await move(rnd.getByRole("button"), 45, 25);
  await expectPosition(rnd, 30, 40);
  await move(rnd.locator(".drag-handle"), 45, 25);
  await expectPosition(rnd, 75, 65);
});

test("honors the cancel selector even when the target is eligible to drag", async ({ page }) => {
  const rnd = await mount(page, { cancel: ".cancel" });
  await move(rnd.getByRole("button"), 45, 25);
  await expectPosition(rnd, 30, 40);
  expect(await page.evaluate(() => window.rndEvents)).toEqual([]);
});

test("does not begin a drag when disabled", async ({ page }) => {
  const rnd = await mount(page, { disableDragging: true });
  await move(rnd.locator(".drag-handle"), 45, 25);
  await expectPosition(rnd, 30, 40);
  expect(await page.evaluate(() => window.rndEvents)).toEqual([]);
});

for (const modifier of ["Control", "Shift", "Alt", "Meta"] as const) {
  test(`${modifier}+click leaves the tile in place and permits the next drag`, async ({ page }) => {
    const rnd = await mount(page);
    const handle = rnd.locator(".drag-handle");

    await handle.click({ modifiers: [modifier] });
    await page.mouse.move(180, 120);
    await expectPosition(rnd, 30, 40);
    expect(await page.evaluate(() => window.rndEvents)).toEqual([]);

    await move(handle, 40, 20);
    await expectPosition(rnd, 70, 60);
  });
}

test("honors allowAnyClick for Shift-dragging", async ({ page }) => {
  const rnd = await mount(page, { allowAnyClick: true });

  await page.keyboard.down("Shift");
  await move(rnd.locator(".drag-handle"), 40, 20);
  await page.keyboard.up("Shift");
  await expectPosition(rnd, 70, 60);
});

test("keeps the last drag position after generated mouse releases in an iframe", async ({ page }) => {
  await page.evaluate(() => {
    document.addEventListener("contextmenu", (event) => event.preventDefault());
    const frame = document.createElement("iframe");
    frame.id = "release-target";
    frame.srcdoc = "<p>Release target</p>";
    frame.style.cssText = "position:fixed;left:430px;top:90px;width:220px;height:220px;z-index:100";
    document.body.append(frame);
  });
  const frame = page.frameLocator("#release-target");
  await expect(frame.getByText("Release target")).toBeVisible();
  await frame.locator("body").evaluate((body) => {
    body.addEventListener("contextmenu", (event) => event.preventDefault());
  });

  const gesture = fc.record({
    axis: fc.constantFrom("both", "x", "y"),
    scale: fc.constantFrom(1, 1.5, 2),
    useGrid: fc.boolean(),
    controlled: fc.boolean(),
    button: fc.constantFrom("left", "middle", "right"),
    dx: fc.integer({ min: 12, max: 40 }).map((value) => value * 2),
    dy: fc.integer({ min: 12, max: 40 }).map((value) => value * 2),
  });

  await fc.assert(fc.asyncProperty(gesture, async ({ axis, scale, useGrid, controlled, button, dx, dy }) => {
    await page.evaluate(() => {
      window.unmountRnd();
      window.rndEvents = [];
    });
    const rnd = await mount(page, {
      allowAnyClick: button !== "left",
      controlled,
      dragAxis: axis,
      dragGrid: useGrid ? [8, 6] : undefined,
      enableResizing: false,
      recordDragStopDelta: true,
      scale,
    });
    const handle = (await rnd.locator(".drag-handle").boundingBox())!;
    const x = handle.x + handle.width / 2;
    const y = handle.y + handle.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down({ button });
    try {
      await page.mouse.move(x + dx * scale, y + dy * scale);
      await expect.poll(() => page.evaluate(() => window.rndEvents.at(-1)?.name)).toBe("drag");
      await page.mouse.move(510, 160);
      await page.evaluate(() => new Promise(requestAnimationFrame));
    } finally {
      await page.mouse.up({ button });
    }

    const release = await page.evaluate(() => ({
      events: window.rndEvents.slice(),
      lastDrag: window.rndEvents.findLast(({ name }) => name === "drag"),
    }));
    expect(release.lastDrag).toBeDefined();

    await page.mouse.move(18, 18);
    await page.mouse.move(28, 36);
    const expectedStop = release.events.find(({ name }) => name === "dragStop") ?? {
      name: "dragStop",
      x: release.lastDrag!.x,
      y: release.lastDrag!.y,
      deltaX: 0,
      deltaY: 0,
    };
    expect(await page.evaluate(() => window.rndEvents)).toEqual([
      ...release.events.filter(({ name }) => name !== "dragStop"),
      expectedStop,
    ]);
    const position = await rnd.evaluate((element) => {
      const { m41, m42 } = new DOMMatrix(getComputedStyle(element).transform);
      return { x: m41, y: m42 };
    });
    expect(position.x).toBeCloseTo(expectedStop.x!);
    expect(position.y).toBeCloseTo(expectedStop.y!);
  }), { seed: 946, numRuns: 24 });
});

test("can cancel a drag in onDragStart", async ({ page }) => {
  const rnd = await mount(page, { preventDrag: true });
  await move(rnd.locator(".drag-handle"), 45, 25);
  await expectPosition(rnd, 30, 40);
  expect(await page.evaluate(() => window.rndEvents)).toEqual([{ name: "dragStart" }]);
});

test("resizes from the left and reports the size delta and new position", async ({ page }) => {
  const rnd = await mount(page);
  await move(rnd.locator(".resize-left"), -20, 0);
  await expect(rnd).toHaveCSS("width", "120px");
  await expect(rnd).toHaveCSS("height", "80px");
  await expectPosition(rnd, 10, 40);
  expect(await page.evaluate(() => window.rndEvents)).toEqual([
    { name: "resizeStart", direction: "left" },
    { name: "resize", direction: "left", width: 20, height: 0, x: 10, y: 40 },
    { name: "resizeStop", direction: "left", width: 20, height: 0, x: 10, y: 40 },
  ]);
});

test("cancels resizing without starting a drag", async ({ page }) => {
  const rnd = await mount(page, { preventResize: true });
  await move(rnd.locator(".resize-right"), 45, 25);
  expect(await page.evaluate(() => window.rndEvents)).toEqual([{ name: "resizeStart", direction: "right" }]);
  await expectPosition(rnd, 30, 40);
  await expect(rnd).toHaveCSS("width", "100px");
  await expect(rnd).toHaveCSS("height", "80px");
});

test("can veto a right-button resize while permitting a left-button resize on the same handle", async ({ page }) => {
  const rnd = await mount(page, { preventRightResize: true });
  const handle = rnd.locator(".resize-right");
  await handle.hover();
  const box = (await handle.boundingBox())!;
  await page.mouse.down({ button: "right" });
  await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2);
  await page.mouse.up({ button: "right" });

  await expect(rnd).toHaveCSS("width", "100px");
  await expectPosition(rnd, 30, 40);
  expect(await page.evaluate(() => window.rndEvents)).toEqual([{ name: "resizeStart", direction: "right" }]);

  await move(handle, 40, 0);
  await expect(rnd).toHaveCSS("width", "140px");
  expect(await page.evaluate(() => window.rndEvents.map(({ name }) => name))).toEqual([
    "resizeStart",
    "resizeStart",
    "resize",
    "resizeStop",
  ]);
});

test("resizes a percentage height from the bottom within a sized parent", async ({ page }) => {
  const rnd = await mount(page, { initialHeight: "50%", enableResizing: { bottom: true }, disableDragging: true });
  const bottomHandle = rnd.locator(".resize-bottom");
  await expect(rnd).toHaveCSS("height", "130px");

  await move(bottomHandle, 0, 26);
  await expect(rnd).toHaveCSS("height", "156px");
  await expectPosition(rnd, 30, 40);

  await move(bottomHandle, 0, -52);
  await expect(rnd).toHaveCSS("height", "104px");
  await expectPosition(rnd, 30, 40);
  expect(await page.evaluate(() => window.rndEvents.slice(-1)[0])).toEqual({
    name: "resizeStop",
    direction: "bottom",
    width: 0,
    height: -52,
    x: 30,
    y: 40,
  });
});

for (const maxHeight of [156, "156", "156px", "60%"]) {
  test(`clamps the height to a maximum of ${JSON.stringify(maxHeight)}`, async ({ page }) => {
    const rnd = await mount(page, {
      initialHeight: "50%",
      maxHeight,
      enableResizing: { bottom: true },
      disableDragging: true,
    });
    await move(rnd.locator(".resize-bottom"), 0, 52);
    await expect(rnd).toHaveCSS("height", "156px");
    expect(await page.evaluate(() => window.rndEvents.slice(-1)[0])).toMatchObject({
      name: "resizeStop",
      height: 26,
    });
  });
}

test("clamps resizing to the parent boundary", async ({ page }) => {
  const rnd = await mount(page, { bounds: "parent" });
  await move(rnd.locator(".resize-right"), 300, 0);
  await expect(rnd).toHaveCSS("width", "290px");
  await expectPosition(rnd, 30, 40);
});

test("snaps resizing to a grid and honors minimum and maximum width", async ({ page }) => {
  const rnd = await mount(page, { resizeGrid: [20, 10], minWidth: 80, maxWidth: 140 });
  const handle = rnd.locator(".resize-right");
  await move(handle, 24, 0);
  await expect(rnd).toHaveCSS("width", "120px");
  await move(handle, 100, 0);
  await expect(rnd).toHaveCSS("width", "140px");
  await move(handle, -100, 0);
  await expect(rnd).toHaveCSS("width", "80px");
});

for (const verticalStep of [0, 10]) {
  test(`keeps the right edge anchored with a vertical resize grid step of ${verticalStep}`, async ({ page }) => {
    const rnd = await mount(page, { resizeGrid: [20, verticalStep] });
    await move(rnd.locator(".resize-left"), -24, 0);
    await expectPosition(rnd, 10, 40);
    await expect(rnd).toHaveCSS("width", "120px");
    await expect(rnd).toHaveCSS("height", "80px");
    expect(await page.evaluate(() => window.rndEvents.slice(-1)[0])).toEqual({
      name: "resizeStop",
      direction: "left",
      width: 20,
      height: 0,
      x: 10,
      y: 40,
    });
  });
}

test("keeps the bottom edge anchored when the horizontal resize grid is zero", async ({ page }) => {
  const rnd = await mount(page, { resizeGrid: [0, 20] });
  await move(rnd.locator(".resize-top"), 0, -24);
  await expectPosition(rnd, 30, 20);
  await expect(rnd).toHaveCSS("width", "100px");
  await expect(rnd).toHaveCSS("height", "100px");
});

test("renders only enabled resize handles", async ({ page }) => {
  const rnd = await mount(page, { enableResizing: { right: true } });
  await expect(rnd.locator(".resize-right")).toBeVisible();
  await expect(rnd.locator(".resize-left, .resize-top")).toHaveCount(0);
});

test("requires a direction to be enabled when using a resize handle map", async ({ page }) => {
  const rnd = await mount(page);
  await expect(rnd.locator(".resize-left")).toBeVisible();

  async function pressTopRight() {
    await page.evaluate(() => { window.rndEvents.length = 0; });
    const box = await rnd.boundingBox();
    if (!box) throw new Error("Expected a resize target");
    await page.mouse.click(box.x + box.width + 3, box.y - 3);
    return page.evaluate(() => window.rndEvents.filter(({ name }) => name === "resizeStart"));
  }

  expect(await pressTopRight()).toEqual([{ name: "resizeStart", direction: "topRight" }]);
  await mount(page, { enableResizing: { topRight: false } });
  await expect(rnd.locator(".resize-left")).toHaveCount(0);
  expect(await pressTopRight()).toEqual([]);
  await mount(page, { enableResizing: { topRight: false, left: true } });
  await expect(rnd.locator(".resize-left")).toBeVisible();
  expect(await pressTopRight()).toEqual([]);
});

test("renders resize handles without placing block elements inside a span", async ({ page }) => {
  const rnd = await mount(page);
  await expect(rnd.locator(".resize-top, .resize-right, .resize-bottom, .resize-left")).toHaveCount(4);
  await expect(rnd.locator("span div")).toHaveCount(0);
});

test("keeps controlled position and size after dragging and resizing", async ({ page }) => {
  const rnd = await mount(page, { controlled: true });
  await move(rnd.locator(".drag-handle"), 25, 15);
  await expectPosition(rnd, 55, 55);
  await move(rnd.locator(".resize-left"), -30, 0);
  await expect(rnd).toHaveCSS("width", "130px");
  await expectPosition(rnd, 25, 55);
});

for (const [axis, resizeHandle, blockedDrag, resizeDrag, beforeResize, afterResize, afterDrag] of [
  ["x", ".resize-top", [0, 40], [0, -20], [70, 40], [70, 20], [100, 20]],
  ["y", ".resize-left", [40, 0], [-20, 0], [30, 80], [10, 80], [10, 110]],
] as const) {
  test(`preserves a controlled ${axis}-axis drag across an orthogonal resize`, async ({ page }) => {
    const rnd = await mount(page, { controlled: true, dragAxis: axis, bounds: "parent" });
    const handle = rnd.locator(".drag-handle");

    await move(handle, ...blockedDrag);
    await expectPosition(rnd, 30, 40);
    await move(handle, 40, 40);
    await expectPosition(rnd, ...beforeResize);
    await move(rnd.locator(resizeHandle), ...resizeDrag);
    await expectPosition(rnd, ...afterResize);
    await move(handle, 30, 30);
    await expectPosition(rnd, ...afterDrag);
  });
}

test("starts dragging from the controlled position after a resize is discarded", async ({ page }) => {
  const rnd = await mount(page, { controlled: true, preventResizeCommit: true });
  await move(rnd.locator(".resize-left"), -30, 0);
  await expect(rnd).toHaveCSS("width", "100px");
  await expectPosition(rnd, 30, 40);

  await rnd.locator(".drag-handle").hover();
  await page.mouse.down();
  await expectPosition(rnd, 30, 40);
  await page.mouse.up();
});

test("updates size and position through the instance API", async ({ page }) => {
  const rnd = await mount(page);
  await page.evaluate(() => {
    window.rnd!.updatePosition({ x: 65, y: 70 });
    window.rnd!.updateSize({ width: 125, height: 95 });
  });
  await expectPosition(rnd, 65, 70);
  await expect(rnd).toHaveCSS("width", "125px");
  await expect(rnd).toHaveCSS("height", "95px");
});
