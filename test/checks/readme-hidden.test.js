import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/readme-hidden.js";
import { findings } from "../context.js";

test("a README in .github and another in the main folder", () => {
  const [finding, ...rest] = findings(check, { ".github/README.md": "", "readme.rst": "" });
  assert.equal(finding.file, ".github/README.md");
  assert.match(finding.message, /not readme\.rst/);
  assert.deepEqual(rest, []);
});

test("only one README is shown, and it is the right one", () => {
  assert.deepEqual(findings(check, { ".github/README.md": "" }), []);
  assert.deepEqual(findings(check, { "README.md": "", "docs/README.md": "" }), []);
  assert.deepEqual(findings(check, { "README.md": "", ".github/workflows/README.md": "" }), []);
  assert.deepEqual(findings(check, { "README.md": "", ".github/readme-template.md": "" }), []);
});
