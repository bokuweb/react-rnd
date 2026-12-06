import { expect, test, type Locator, type Page } from "@playwright/test";
import { build } from "esbuild";
import { resolve } from "node:path";
import type { FixtureOptions } from "./rnd-fixture";

const fixtureUrl = "http://react-rnd.test/";
let fixtureScript: string;
let pageErrors: Error[];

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

async function move(target: Locator, dx: number, dy: number) {
  const box = await target.boundingBox();
  if (!box) throw new Error("Expected an interaction target");
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const { mouse } = target.page();
  await mouse.move(x, y);
  await mouse.down();
  await mouse.move(x + dx, y + dy);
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

test("snaps drag movement to the configured grid", async ({ page }) => {
  const rnd = await mount(page, { dragGrid: [20, 15] });
  await move(rnd.locator(".drag-handle"), 29, 38);
  await expectPosition(rnd, 50, 85);
});

for (const bounds of ["parent", "#boundary"]) {
  test(`clamps dragging to ${bounds} on both edges`, async ({ page }) => {
    const rnd = await mount(page, { bounds });
    const handle = rnd.locator(".drag-handle");
    await move(handle, 350, 280);
    await expectPosition(rnd, 220, 180);
    await move(handle, -350, -280);
    await expectPosition(rnd, 0, 0);
  });
}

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
    await move(handle, -350, -280);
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

test("renders only enabled resize handles", async ({ page }) => {
  const rnd = await mount(page, { enableResizing: { right: true } });
  await expect(rnd.locator(".resize-right")).toBeVisible();
  await expect(rnd.locator(".resize-left, .resize-top")).toHaveCount(0);
});

test("keeps controlled position and size after dragging and resizing", async ({ page }) => {
  const rnd = await mount(page, { controlled: true });
  await move(rnd.locator(".drag-handle"), 25, 15);
  await expectPosition(rnd, 55, 55);
  await move(rnd.locator(".resize-left"), -30, 0);
  await expect(rnd).toHaveCSS("width", "130px");
  await expectPosition(rnd, 25, 55);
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
