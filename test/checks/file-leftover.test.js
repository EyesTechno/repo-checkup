import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/file-leftover.js";
import { findings } from "../context.js";

const found = (...paths) => findings(check, Object.fromEntries(paths.map((path) => [path, null])));

test("one finding for each kind and folder", () => {
  const all = found("a/x.pyc", "a/y.pyc", "a/.DS_Store", "b/.DS_Store");
  assert.deepEqual(
    all.map(({ file }) => file),
    ["a/.DS_Store", "a/x.pyc", "b/.DS_Store"],
  );
  assert.match(all[1].message, /1 more in the same folder/);
});

test("every kind", () => {
  for (const path of ["Thumbs.db", "desktop.ini", "src/.a.js.swp", "a.js.orig", "a.js.rej", "a.pyo"]) {
    assert.equal(found(path).length, 1, path);
  }
});

test("test data can have them, except the ones of the system", () => {
  assert.deepEqual(found("test/a.js.orig", "tests/a.pyc", "fixtures/desktop.ini"), []);
  assert.equal(found("test/.DS_Store").length, 1);
});

test("names that only look similar", () => {
  assert.deepEqual(found("origin.js", "a.original", "swp", "a.py", "DS_Store.md", "assets/icon.swp"), []);
  assert.deepEqual(found("vendor/a/Cargo.toml.orig"), []);
});
