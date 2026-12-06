const assert = require("node:assert/strict");
const { test } = require("node:test");
const { createElement } = require("react");
const { renderToString } = require("react-dom/server");
const { Rnd } = require("..");

test("the CommonJS package renders on the server", () => {
  const markup = renderToString(
    createElement(
      Rnd,
      { default: { x: 0, y: 0, width: 120, height: 90 }, enableResizing: false },
      createElement("span", null, "Panel"),
    ),
  );

  assert.match(markup, /width:120px/);
  assert.match(markup, /height:90px/);
  assert.match(markup, /<span>Panel<\/span>/);
});
