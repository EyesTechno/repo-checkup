import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/git-ignored-file.js";
import { findings } from "../context.js";

const found = (rule, ...paths) =>
  findings(
    check,
    { ".gitignore": "" },
    paths.map((path) => ({ path, kind: "file", ignored: rule })),
  );
const rule = (pattern) => ({ file: ".gitignore", line: 3, pattern });

test("one finding for each rule, in the .gitignore", () => {
  const [finding, ...others] = found(rule("a.log"), "a.log", "logs/a.log");
  assert.equal(others.length, 0);
  assert.equal(finding.file, ".gitignore");
  assert.equal(finding.line, 3);
  assert.match(finding.message, /^The rule "a\.log" excludes 2 files that are in git, such as "a\.log"\.$/);
  const [one] = found(rule("a.log"), "a.log");
  assert.match(one.message, /^The rule "a\.log" excludes "a\.log", which is in git\.$/);
  const all = findings(check, {}, [
    { path: "a.log", kind: "file", ignored: rule("a.log") },
    { path: "config/local.yml", kind: "file", ignored: { ...rule("/config/local.yml"), line: 4 } },
  ]);
  assert.deepEqual(
    all.map(({ line }) => line),
    [3, 4],
  );
});

test("a rule that is not known", () => {
  const [{ file, line, message }] = found(true, "logs/a.log");
  assert.deepEqual([file, line], ["logs/a.log", null]);
  assert.match(message, /^A \.gitignore excludes "logs\/a\.log"/);
});

test("a wide rule, because people add some files to it on purpose", () => {
  for (const pattern of ["*", "/*", "**", "/**/*", ".*", "*.png", "images/*.png", "images/", "images", "[Ii]mages/"])
    assert.deepEqual(found(rule(pattern), "images/.logo.png", "images/a.png"), [], pattern);
  assert.deepEqual(found(rule(".env*"), ".env.example", "app/.env.template"), []);
});

test("files that keep a folder in git, settings of editors and test data", () => {
  assert.deepEqual(found(rule(".gitkeep"), "logs/.gitkeep"), []);
  assert.deepEqual(found(rule("settings.json"), ".vscode/settings.json", "test/fixtures/settings.json"), []);
  assert.deepEqual(found(rule("index.js"), "demo/node_modules/a/index.js"), []);
  assert.deepEqual(found(rule("a.log")), []);
});
