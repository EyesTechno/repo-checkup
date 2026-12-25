import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/readme-missing.js";
import { findings } from "../context.js";

test("no README where GitHub looks", () => {
  const [finding, ...rest] = findings(check, { "a.js": "", "src/README.md": "", "readme-template.md": "" });
  assert.equal(finding.file, "README.md");
  assert.equal(finding.line, null);
  assert.deepEqual(rest, []);
});

test("a README of any kind", () => {
  for (const path of ["README.md", "readme.rst", "README", "docs/README.md", ".github/README.txt"]) {
    assert.deepEqual(findings(check, { "a.js": "", [path]: "" }), [], path);
  }
  assert.deepEqual(findings(check, {}, [{ path: "README.md", kind: "symlink" }]), []);
  assert.deepEqual(findings(check, {}), [], "an empty repository");
});
