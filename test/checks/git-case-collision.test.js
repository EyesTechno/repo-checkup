import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/git-case-collision.js";
import { findings } from "../context.js";

const found = (...paths) => findings(check, Object.fromEntries(paths.map((path) => [path, ""])));

test("files that only differ in capital letters", () => {
  const [finding, ...rest] = found("src/Logo.png", "src/logo.png", "src/other.png");
  assert.equal(finding.file, "src/logo.png");
  assert.match(finding.message, /"src\/Logo.png" and "src\/logo.png"/);
  assert.deepEqual(rest, []);
});

test("the capital letters can be in a folder", () => {
  assert.equal(found("Docs/a.md", "docs/a.md").length, 1);
  assert.deepEqual(found("Docs/a.md", "docs/b.md"), [], "the folders join without losing anything");
});

test("a file and a folder", () => {
  assert.equal(found("Build", "build/a.js", "build/b.js").length, 1);
});

test("accents stored in two ways", () => {
  assert.equal(found("caf\u00e9.md", "cafe\u0301.md").length, 1);
  assert.deepEqual(found("caf\u00e9.md", "cafe.md"), []);
});

test("links and submodules count", () => {
  assert.equal(findings(check, { "a.md": "" }, [{ path: "A.md", kind: "symlink" }]).length, 1);
});
