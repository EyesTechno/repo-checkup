import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/readme-broken-table.js";
import { findings, lines } from "../context.js";

const of = (text) => findings(check, { "README.md": text });

test("tables with different numbers of columns", () => {
  const [{ line, message }] = of("# A\n\n| a | b | c |\n| --- | --- |\n| 1 | 2 | 3 |\n");
  assert.equal(line, 4);
  assert.match(message, /has 3 columns and this line has 2/);
  assert.deepEqual(lines(check, { "README.md": "a | b\n--- | --- | ---\n" }), [2]);
  assert.deepEqual(
    lines(check, { "README.md": "| `a | b` | c |\n|---|---|\n" }),
    [2],
    "a bar in code separates",
  );
});

test("tables that are right", () => {
  assert.deepEqual(of("| a | b |\r\n| :-- | --: |\r\n| 1 |\r\n"), [], "other rows can be shorter");
  assert.deepEqual(of("a | b\n-|-\n"), []);
  assert.deepEqual(of("| `a \\| b` | c |\n|---|---|\n"), []);
  assert.deepEqual(of("> | a | b |\n> |---|---|\n\n- | a |\n  |---|\n"), []);
  assert.deepEqual(of("| a | b |\n|---|---|\n| 1 | 2 |\n|---|\n"), [], "a line inside a table");
});

test("things that are not tables", () => {
  assert.deepEqual(of("a | b | c\n---\n\nText\n---|---\n"), []);
  assert.deepEqual(of("```\n| a | b | c |\n|---|---|\n```\n<!--\n| a | b | c |\n|---|---|\n-->\n"), []);
});
