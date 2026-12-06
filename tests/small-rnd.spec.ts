import { expect, test, type Page } from "@playwright/test";
import { build } from "esbuild";
import { resolve } from "node:path";

let fixtureScript: string;

test.beforeAll(async () => {
  const result = await build({
    entryPoints: [resolve(__dirname, "rnd-fixture.tsx")],
    bundle: true,
    write: false,
    define: { "process.env.NODE_ENV": '"production"' },
  });
  fixtureScript = result.outputFiles[0].text;
});

async function move(page: Page, x: number, y: number, dx: number, dy: number) {
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy);
  await page.mouse.up();
}

for (const { width, height, direction, anchor, delta, bounds } of [
  { width: 100, height: 10, direction: "bottom", anchor: [50, 9], delta: [0, 12] },
  { width: 10, height: 80, direction: "right", anchor: [9, 40], delta: [12, 0] },
  { width: 10, height: 10, direction: "bottomRight", anchor: [9, 9], delta: [12, 12], bounds: "parent" },
]) {
  test(`drags a ${width}×${height} Rnd without losing its ${direction} resize handle`, async ({ page }) => {
    await page.setContent('<!doctype html><div id="root"></div>');
    await page.addScriptTag({ content: fixtureScript });
    await page.evaluate(({ width, height, bounds }) => {
      window.mountRnd({ useDefaultResizeHandles: true, bounds });
      window.rnd!.updateSize({ width, height });
    }, { width, height, bounds });
    const rnd = page.getByTestId("rnd");
    await expect(rnd).toHaveCSS("width", `${width}px`);
    await expect(rnd).toHaveCSS("height", `${height}px`);

    const initial = (await rnd.boundingBox())!;
    await move(page, initial.x + width / 2, initial.y + height / 2, 24, 17);
    await expect(rnd).toHaveCSS("transform", "matrix(1, 0, 0, 1, 54, 57)");
    expect(await page.evaluate(() => window.rndEvents.at(-1))).toEqual({ name: "dragStop", x: 54, y: 57 });

    const dragged = (await rnd.boundingBox())!;
    await move(page, dragged.x + anchor[0], dragged.y + anchor[1], delta[0], delta[1]);
    await expect(rnd).toHaveCSS("width", `${width + delta[0]}px`);
    await expect(rnd).toHaveCSS("height", `${height + delta[1]}px`);
    expect(await page.evaluate(() => window.rndEvents.at(-1))).toMatchObject({ name: "resizeStop", direction });
  });
}
