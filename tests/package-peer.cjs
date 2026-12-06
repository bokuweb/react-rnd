const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { mkdtempSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join, resolve } = require("node:path");
const { test } = require("node:test");
const { chromium } = require("@playwright/test");
const { build } = require("esbuild");
const { peerDependencies } = require("../package.json");

const project = resolve(__dirname, "..");

test("the packed package supports its minimum React peers", async (t) => {
  const [, version] = /^>=(\d+\.\d+\.\d+)$/.exec(peerDependencies.react);
  assert.equal(peerDependencies["react-dom"], peerDependencies.react);

  const consumer = mkdtempSync(join(tmpdir(), "react-rnd-peer-"));
  t.after(() => rmSync(consumer, { recursive: true, force: true }));

  const tarball = join(consumer, "react-rnd.tgz");
  execFileSync("pnpm", ["pack", "--out", tarball], { cwd: project });
  execFileSync(
    "npm",
    [
      "install",
      "--ignore-scripts",
      "--no-audit",
      "--no-fund",
      "--no-package-lock",
      tarball,
      `react@${version}`,
      `react-dom@${version}`,
    ],
    { cwd: consumer },
  );

  const markup = execFileSync(
    process.execPath,
    [
      "-e",
      `
      const assert = require("node:assert/strict");
      const { createRequire } = require("node:module");
      const React = require("react");
      const { renderToString } = require("react-dom/server");
      const { Rnd } = require("react-rnd");
      const requireFromRnd = createRequire(require.resolve("react-rnd"));
      assert.throws(() => requireFromRnd.resolve("react-draggable"), { code: "MODULE_NOT_FOUND" });
      console.log(renderToString(React.createElement(Rnd, { enableResizing: false },
        React.createElement("span", null, "Panel"))));
    `,
    ],
    { cwd: consumer, encoding: "utf8" },
  );

  assert.match(markup, /<span>Panel<\/span>/);

  await t.test("synchronous removal in onDragStop produces no React warning", async (t) => {
    const { outputFiles } = await build({
      stdin: {
        contents: `
          const { createElement } = require("react");
          const { render } = require("react-dom");
          const { Rnd } = require("react-rnd");
          const root = document.querySelector("#root");

          render(createElement(Rnd, {
            default: { x: 30, y: 40, width: 180, height: 120 },
            enableResizing: false,
            onDragStop: () => render(createElement("p", null, "Removed"), root),
          }, createElement("span", null, "Drag me")), root);
        `,
        resolveDir: consumer,
      },
      bundle: true,
      define: { "process.env.NODE_ENV": '"development"' },
      write: false,
    });
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage();
    const diagnostics = [];
    page.on("console", message => {
      if (message.type() === "warning" || message.type() === "error") {
        diagnostics.push(message.text());
      }
    });
    page.on("pageerror", error => diagnostics.push(error.message));
    await page.setContent('<!DOCTYPE html><div id="root"></div>');
    await page.addScriptTag({ content: outputFiles[0].text });

    const tile = page.getByText("Drag me", { exact: true });
    const start = await tile.boundingBox();
    assert.ok(start);
    await page.mouse.move(start.x + 5, start.y + 5);
    await page.mouse.down();
    await page.mouse.move(start.x + 45, start.y + 25);
    assert.equal((await tile.boundingBox()).x, start.x + 40);
    await page.mouse.up();

    assert.equal(await page.getByText("Removed", { exact: true }).count(), 1);
    assert.equal(await tile.count(), 0);
    assert.deepEqual(diagnostics, []);
  });
});
