import assert from "node:assert/strict";
import test from "node:test";
import { github } from "../src/formats/github.js";
import { json } from "../src/formats/json.js";
import { sarif } from "../src/formats/sarif.js";
import { summary } from "../src/formats/summary.js";
import { text } from "../src/formats/text.js";

const checks = [{ id: "a-check", title: "A", severity: "note" }];
const finding = {
  check: "a-check",
  severity: "note",
  file: "a b.md",
  line: 3,
  message: "Bad.",
  fix: "Do it.",
};
const show = (format, changes = {}) =>
  format({ findings: [{ ...finding, ...changes }], checks, files: 1, version: "1.0.0" });

test("text", () => {
  assert.equal(
    show(text),
    "note a b.md:3 a-check\n  Bad.\n  Fix: Do it.\n\n1 note, 1 check run on 1 tracked file.\n" +
      "To know more about one, use its name: --explain a-check\n",
  );
  assert.equal(
    text({ findings: [], checks, files: 2 }),
    "No problems found, 1 check run on 2 tracked files.\n",
  );
  assert.ok(!show(text, { file: "\u001b[2Jx\n::error::y" }).includes("\u001b"));
  assert.ok(!show(text, { file: "x\n::error::y" }).includes("\n::"));
});

test("json", () => {
  assert.deepEqual(JSON.parse(show(json)), { version: "1.0.0", checks: ["a-check"], findings: [finding] });
});

test("github escapes what could end the command", () => {
  assert.equal(show(github), "::notice file=a b.md,line=3,title=a-check::Bad.%0AFix: Do it.\n");
  assert.equal(
    show(github, { file: "a,b:c\n%", line: null, message: "x\r\n::error::y" }),
    "::notice file=a%2Cb%3Ac%0A%25,title=a-check::x%0D%0A::error::y%0AFix: Do it.\n",
  );
});

test("github says how many annotations are not shown", () => {
  const all = (count, severity) => Array(count).fill({ ...finding, severity });
  const log = (findings) => github({ findings, checks });
  assert.doesNotMatch(log([...all(10, "note"), ...all(10, "error")]), /only in this log/);
  assert.match(log([...all(12, "note"), ...all(11, "error"), ...all(3, "warning")]), /so 3 of these are only/);
});

test("summary", () => {
  const table = show(summary, { file: "a|b_<img>\n`c`.md", message: "Use [x](y)." });
  const row = table.split("\n").find((text) => text.startsWith("| Note"));
  assert.equal(row.split("|").length, 5, "the name of the file does not add columns");
  assert.doesNotMatch(row, /<img|`|\[x\]/);
  assert.match(row, /\[a-check\]\(https:/);
  assert.match(summary({ findings: [], checks }), /No problems found/);
  const many = summary({ findings: Array(600).fill(finding), checks });
  assert.match(many, /Problems found: 600[^]*The log has 100 more/);
});

test("sarif", () => {
  const [run] = JSON.parse(show(sarif, { line: null })).runs;
  assert.equal(run.tool.driver.rules[0].id, "a-check");
  assert.match(run.tool.driver.rules[0].helpUri, /docs\/checks\/a-check\.md$/);
  assert.equal(run.results[0].level, "note");
  assert.deepEqual(run.results[0].locations[0].physicalLocation, {
    artifactLocation: { uri: "a%20b.md" },
    region: { startLine: 1 },
  });
});
