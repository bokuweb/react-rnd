import { expect, test, type Page } from "@playwright/test";
import { build } from "esbuild";
import { resolve } from "node:path";
import type { FixtureOptions } from "./rnd-fixture";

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

test.skip(({ browserName }) => browserName !== "chromium", "Uses Chromium's native scrollbar controls");
test.use({
  launchOptions: {
    ignoreDefaultArgs: ["--hide-scrollbars"],
    args: ["--disable-features=OverlayScrollbar,FluentOverlayScrollbar"],
  },
});

const scale = 1.5;

async function mountScroller(page: Page, direction: NonNullable<FixtureOptions["scrollbarDirection"]>) {
  await page.setContent('<!doctype html><div id="root"></div>');
  await page.addScriptTag({ content: fixtureScript });
  await page.addStyleTag({ content: "[data-testid=scroller]::-webkit-scrollbar { width: 18px; height: 18px; }" });
  await page.evaluate(({ direction, scale }) => {
    window.mountRnd({ scrollbarDirection: direction, scale, enableResizing: false });
  }, { direction, scale });
  return page.getByTestId("scroller");
}

for (const scrollbarDirection of ["ltr", "rtl"] as const) {
  test(`keeps ${scrollbarDirection} scrollbar presses from starting a drag`, async ({ page }) => {
    const scroller = await mountScroller(page, scrollbarDirection);
    const rnd = page.getByTestId("rnd");
    const metrics = await scroller.evaluate((node) => ({
      verticalGutter: node.offsetWidth - node.clientWidth - 6,
      horizontalGutter: node.offsetHeight - node.clientHeight - 6,
      clientLeft: node.clientLeft,
      clientTop: node.clientTop,
      clientHeight: node.clientHeight,
    }));
    expect(metrics.verticalGutter).toBe(18);
    expect(metrics.horizontalGutter).toBe(18);

    const rect = (await scroller.boundingBox())!;
    const gutterX = scrollbarDirection === "rtl" ? rect.x + 12 * scale : rect.x + rect.width - 12 * scale;
    const gutterY = rect.y + (metrics.clientTop + metrics.clientHeight + 9) * scale;
    await page.mouse.click(gutterX, rect.y + 9 * scale);
    await page.mouse.click(rect.x + (metrics.clientLeft + 6) * scale, gutterY);
    expect(await page.evaluate(() => window.rndEvents)).toEqual([]);
    await expect(rnd).toHaveCSS("transform", "matrix(1, 0, 0, 1, 30, 40)");

    await page.mouse.click(rect.x + rect.width - scale, rect.y + 9 * scale);
    expect(await page.evaluate(() => window.rndEvents.map(({ name }) => name))).toEqual(["dragStart", "dragStop"]);
    await page.evaluate(() => { window.rndEvents = []; });

    const contentX = rect.x + (metrics.clientLeft + 6) * scale;
    const contentY = rect.y + (metrics.clientTop + 6) * scale;
    await page.mouse.move(contentX, contentY);
    await page.mouse.down();
    await page.mouse.move(contentX + 30, contentY + 15);
    await page.mouse.up();
    await expect(rnd).toHaveCSS("transform", "matrix(1, 0, 0, 1, 50, 50)");
    expect(await page.evaluate(() => window.rndEvents.map(({ name }) => name))).toEqual([
      "dragStart",
      "drag",
      "dragStop",
    ]);
  });
}

test("leaves the extra blank space of a both-edges gutter draggable", async ({ page }) => {
  const scroller = await mountScroller(page, "ltr");
  await scroller.evaluate((node) => { node.style.scrollbarGutter = "stable both-edges"; });
  expect(await scroller.evaluate((node) => node.clientLeft)).toBe(21);
  const rect = (await scroller.boundingBox())!;
  await page.mouse.click(rect.x + 12 * scale, rect.y + 9 * scale);
  expect(await page.evaluate(() => window.rndEvents.map(({ name }) => name))).toEqual(["dragStart", "dragStop"]);
});
