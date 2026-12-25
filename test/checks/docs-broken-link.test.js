import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/docs-broken-link.js";
import { findings, lines } from "../context.js";

test("links to files that are not there", () => {
  for (const path of ["CONTRIBUTING.md", ".github/SECURITY.md", "SUPPORT.md", "code_of_conduct.md"]) {
    assert.deepEqual(lines(check, { [path]: "# A\n\n[a](no.md)\n" }), [3], path);
  }
});

test("the path starts in the folder of the file", () => {
  const files = { LICENSE: "", ".github/CONTRIBUTING.md": "[a](LICENSE)\n[b](../LICENSE)\n[c](/LICENSE)" };
  assert.deepEqual(lines(check, files), [1]);
});

test("links that are not looked at", () => {
  const text = "[a](https://example.com) [b](#part) [c](../../issues)\n\n```md\n[d](no.md)\n```\n";
  assert.deepEqual(findings(check, { "CONTRIBUTING.md": text }), []);
  assert.deepEqual(findings(check, { "docs/CONTRIBUTING.md": "[a](no.md)", "NOTES.md": "[a](no.md)" }), []);
});
