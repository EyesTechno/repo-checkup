import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/git-conflict-markers.js";
import { findings } from "../context.js";

// Built here so that this file has no conflict of its own.
const conflict = ["<".repeat(7) + " HEAD", "a", "=".repeat(7), "b", ">".repeat(7) + " topic"].join("\n");
const found = (path, text) => findings(check, { [path]: text });

test("a conflict is found once for each file", () => {
  assert.equal(found("a.js", `x\n${conflict}\n`)[0].line, 2);
  assert.equal(found("a.js", conflict.replaceAll("\n", "\r\n")).length, 1);
  const two = found("a.js", `${conflict}\n${conflict}\n`);
  assert.equal(two.length, 1);
  assert.match(two[0].message, /has 2 merge conflicts/);
});

test("the version in the middle of diff3 is fine too", () => {
  assert.equal(found("a.js", conflict.replace("a\n", `a\n${"|".repeat(7)} base\nc\n`)).length, 1);
});

test("markers that are not a conflict", () => {
  const [start, , middle, , end] = conflict.split("\n");
  for (const lines of [[start], [middle], [end], [start, end], [middle, start, end], [end, middle, start]]) {
    assert.deepEqual(found("a.js", lines.join("\n")), [], lines.join(" "));
  }
  assert.deepEqual(found("a.js", conflict.replace(/^/gm, "  ")), [], "inside a text");
  assert.deepEqual(found("a.rst", "Title\n=======\n"), []);
});

test("tests and guides are left out", () => {
  assert.deepEqual(found("test/merge.txt", conflict), []);
  assert.deepEqual(found("src/merge.test.js", conflict), []);
  assert.deepEqual(found("guide.md", `\`\`\`\n${conflict}\n\`\`\`\n`), []);
  assert.equal(found("guide.md", `Text\n\n${conflict}\n`)[0].line, 3);
});

test("a guide inside a program", () => {
  const guide = (mark) => `const HELP = \`Conflicts look so:\n${mark}\n${conflict}\n${mark}\n\``;
  for (const mark of ["\\`\\`\\`", "```", "```diff"]) assert.deepEqual(found("main.js", guide(mark)), [], mark);
  assert.equal(found("main.js", `const a = \`b\`\n${conflict}`).length, 1);
});

test("a conflict that only starts right below a block of code", () => {
  const text = `"""Runs it:\n\`\`\`\nrun()\n\`\`\`\n${conflict}\n"""\n`;
  assert.equal(found("main.py", text)[0].line, 5);
  assert.equal(found("notes.txt", `\`\`\`\n${conflict}`).length, 1, "nothing closes the block");
});

test("blocks of code in AsciiDoc", () => {
  const block = (mark, before = "") => `Title\n-----\n\nText\n${before}\n${mark}\nx\n${conflict}\n${mark}\n`;
  assert.deepEqual(found("guide.adoc", block("----")), []);
  assert.deepEqual(found("guide.adoc", block("----------").replaceAll("\n", "\r\n")), []);
  assert.deepEqual(found("guide.asciidoc", block("....", "[listing]")), []);
  assert.deepEqual(found("guide.adoc", block("----", "+")), []);
  assert.equal(found("guide.adoc", `Title\n-----\n\n${conflict}\n`)[0].line, 4, "below a title");
  assert.equal(found("guide.adoc", `\n----\na\n----\n\n${conflict}\n`)[0].line, 6, "after a block");
  assert.equal(found("guide.txt", block("----")).length, 1);
});
