const assert = require("node:assert/strict");
const { execSync } = require("node:child_process");
const { readFileSync } = require("node:fs");
const { join, posix } = require("node:path");
const { test } = require("node:test");
const ts = require("typescript");
const manifest = require("../package.json");

const root = join(__dirname, "..");

test("both JavaScript entry points ship with adjacent Flow declarations", () => {
  const pack = JSON.parse(
    execSync("pnpm --config.ignore-scripts=true pack --dry-run --json", { cwd: root, encoding: "utf8" }),
  );
  const files = new Set(pack.files.map((file) => file.path));

  for (const entry of [manifest.main, manifest.module]) {
    const declaration = `${posix.normalize(entry)}.flow`;
    assert.ok(files.has(declaration), `Missing ${declaration} from the package`);
  }
});

test("the Flow resize-start callback allows returning false", () => {
  const path = join(root, "src", "index.js.flow");
  const source = ts.createSourceFile("index.ts", readFileSync(path, "utf8"), ts.ScriptTarget.Latest);
  const callback = source.statements.find(
    (node) => ts.isTypeAliasDeclaration(node) && node.name.text === "RndResizeStartCallback",
  );

  assert.ok(callback && ts.isFunctionTypeNode(callback.type), "Missing Flow resize-start callback signature");
  const returnType = callback.type.type;
  assert.ok(ts.isUnionTypeNode(returnType), `Expected void | boolean, got ${returnType.getText(source)}`);
  assert.deepEqual(returnType.types.map((node) => node.getText(source)).sort(), ["boolean", "void"]);
});
