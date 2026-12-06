const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { mkdtempSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join, resolve } = require("node:path");
const { test } = require("node:test");
const { peerDependencies } = require("../package.json");

const project = resolve(__dirname, "..");

test("the packed package renders with its minimum React peers", (t) => {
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
});
