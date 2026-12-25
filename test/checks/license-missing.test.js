import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/license-missing.js";
import { findings, lines } from "../context.js";

const manifest = (license, more = "") => ({
  "package.json": `{\n  "license": ${JSON.stringify(license)}${more}\n}`,
});

test("a license without its text", () => {
  const [{ line, message }] = findings(check, { ...manifest("MIT"), "vendor/LICENSE": "" });
  assert.equal(line, 2);
  assert.match(message, /is MIT/);
  assert.deepEqual(lines(check, { "Cargo.toml": '[package]\nlicense = "MIT OR Apache-2.0"\n' }), [2]);
  assert.deepEqual(
    lines(check, { "pyproject.toml": '[project]\nname = "a"\nlicense = "BSD-3-Clause"\n' }),
    [3],
  );
});

test("licenses in the main folder", () => {
  const names = ["LICENSE", "license", "LICENCE.txt", "LICENSE-MIT", "License.md", "COPYING", "UNLICENSE"];
  for (const name of [...names, "LICENSES/MIT.txt"]) {
    assert.deepEqual(findings(check, { ...manifest("MIT"), [name]: "" }), [], name);
  }
  assert.deepEqual(findings(check, manifest("MIT"), [{ path: "LICENSE", kind: "symlink" }]), []);
});

test("code with no license to show", () => {
  assert.deepEqual(findings(check, manifest("UNLICENSED")), []);
  assert.deepEqual(findings(check, manifest("SEE LICENSE IN docs/terms.md")), []);
  assert.deepEqual(findings(check, manifest("ISC", ',\n  "private": true')), []);
  assert.deepEqual(findings(check, { "package.json": "{}", "Cargo.toml": "[package]\n" }), []);
  assert.deepEqual(
    findings(check, { "pyproject.toml": '[project]\nlicense = { file = "terms.txt" }\n' }),
    [],
  );
  assert.deepEqual(findings(check, { "a.js": "" }), []);
});
