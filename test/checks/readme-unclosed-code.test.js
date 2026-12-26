import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/readme-unclosed-code.js";
import { findings, lines } from "../context.js";

const of = (text) => findings(check, { "README.md": text });

test("blocks that are not closed", () => {
  const [{ line, message }] = of("# A\n\n```sh\nnpm i\n\nThen:\n\n```js\na();\n```\n");
  assert.equal(line, 3);
  assert.match(message, /starts at line 8/);
  assert.deepEqual(lines(check, { "README.md": "```\nnpm i\n\n## Use\n\nText\n" }), [1]);
  assert.deepEqual(lines(check, { "README.md": "~~~\na\n\n~~~js\nb\n~~~\n" }), [1]);
});

test("a block that shows another one needs a longer fence", () => {
  assert.deepEqual(lines(check, { "README.md": "```md\n```js\na();\n```\n```\n" }), [1]);
  assert.deepEqual(of("````md\n```js\na();\n```\n````\n"), []);
});

test("marks inside a comment are only text", () => {
  assert.deepEqual(of("<!-- ## Old\n\n```sh\nnpm i\n``` -->\n\n## Use\n\n```js\na();\n```\n\nText\n"), []);
  assert.deepEqual(lines(check, { "README.md": "<!-- a -->\n```sh\nnpm i\n\n## Use\n\nText\n" }), [2]);
  assert.deepEqual(lines(check, { "README.md": "```html\n<!-- a\n```\n\n```sh\nnpm i\n\n## Use\n" }), [5]);
});

test("blocks that are right", () => {
  assert.deepEqual(of("```js\na();\n```\n\n~~~\n```js\n~~~\n\n```\n# a comment\n```\n"), []);
  assert.deepEqual(of("Text\n\n```js\na();\n"), [], "at the end it looks the same");
  assert.deepEqual(of("- a\n\n  ```sh\n  npm i\n\n# The list closes it\n"), []);
  assert.deepEqual(
    of("```md\n1. a\n\n     ```js\n     b();\n     ```\n```\n\n```js\nc();\n```\n"),
    [],
    "far inside",
  );
  assert.deepEqual(of("```\n- ```\n> ```\n```\n\n```js\nc();\n```\n"), [], "in a list or quote inside");
  assert.deepEqual(of('```py\ndef a():\n  """\n  ```py\n  a()\n  """\n```\n'), [], "an example in a comment");
  assert.deepEqual(of("```\nUse ```js to start\n```\n"), []);
});
