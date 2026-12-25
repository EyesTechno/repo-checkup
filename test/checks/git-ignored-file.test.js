import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/git-ignored-file.js";
import { findings } from "../context.js";

const found = (...paths) =>
  findings(
    check,
    { "a.js": "" },
    paths.map((path) => ({ path, kind: "file", ignored: true })),
  );

test("one finding for each folder", () => {
  const all = found("logs/a.log", "logs/b.log", "c.log");
  assert.deepEqual(
    all.map(({ file }) => file),
    ["c.log", "logs/a.log"],
  );
  assert.match(all[1].message, /1 more in the same folder/);
});

test("files that are often added on purpose", () => {
  assert.deepEqual(found("logs/.gitkeep", ".vscode/settings.json", "test/fixtures/a.log"), []);
  assert.deepEqual(found("demo/node_modules/a/index.js"), []);
  assert.deepEqual(found(), []);
});
