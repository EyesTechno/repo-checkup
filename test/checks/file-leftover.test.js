import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/file-leftover.js";
import { findings } from "../context.js";

const found = (...paths) => findings(check, Object.fromEntries(paths.map((path) => [path, null])));

test("one finding for each kind", () => {
  const all = found("a/x.pyc", "a/y.pyc", "a/.DS_Store", "b/.DS_Store");
  assert.deepEqual(
    all.map(({ file }) => file),
    ["a/.DS_Store", "a/x.pyc"],
  );
  assert.match(all[0].message, /The same happens in b\/\.DS_Store\.$/);
});

test("every kind", () => {
  for (const path of ["Thumbs.db", "desktop.ini", "src/.a.js.swp", "a.js.orig", "a.js.rej", "a.pyo"]) {
    assert.equal(found(path).length, 1, path);
  }
});

test("test data and code of others can have them, except the ones of the system", () => {
  assert.deepEqual(found("test/a.js.orig", "tests/a.pyc", "fixtures/desktop.ini", "vendor/pack/a.js.orig"), []);
  for (const path of ["test/.DS_Store", "vendor/.DS_Store"]) assert.equal(found(path).length, 1, path);
});

test("names that only look similar", () => {
  assert.deepEqual(found("origin.js", "a.original", "swp", "a.py", "DS_Store.md", "assets/icon.swp"), []);
  assert.deepEqual(found("vendor/a/Cargo.toml.orig"), []);
});
