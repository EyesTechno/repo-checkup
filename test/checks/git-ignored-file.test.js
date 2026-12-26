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
const LOGS = { file: ".gitignore", line: 3, pattern: "*.log" };

test("one finding for each rule, in the .gitignore", () => {
  const [finding, ...others] = found(LOGS, "logs/a.log", "logs/b.log", "c.log");
  assert.equal(others.length, 0);
  assert.equal(finding.file, ".gitignore");
  assert.equal(finding.line, 3);
  assert.match(finding.message, /^The rule "\*\.log" excludes 3 files that are in git, such as "logs\/a\.log"\.$/);
  assert.match(found(LOGS, "a.log")[0].message, /^The rule "\*\.log" excludes "a\.log", which is in git\.$/);
  const all = findings(check, {}, [
    { path: "a.log", kind: "file", ignored: LOGS },
    { path: "build.sh", kind: "file", ignored: { file: ".gitignore", line: 4, pattern: "build*" } },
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

test("files that are often added on purpose", () => {
  assert.deepEqual(found(LOGS, "logs/.gitkeep", ".vscode/settings.json", "test/fixtures/a.log"), []);
  assert.deepEqual(found(LOGS, "demo/node_modules/a/index.js"), []);
  assert.deepEqual(found(LOGS), []);
  const env = { file: ".gitignore", line: 1, pattern: ".env*" };
  assert.deepEqual(found(env, ".env.example", "app/.env.local.example", ".env.template", "config.sample.json"), []);
  assert.equal(found(env, ".env").length, 1);
});

test("a rule that excludes everything is a way to choose the files", () => {
  for (const pattern of ["*", "/*", "**", "/**/*"])
    assert.deepEqual(found({ file: ".gitignore", line: 1, pattern }, "a.js"), [], pattern);
});
