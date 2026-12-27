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

test("the fix has the path to write", () => {
  const files = { LICENSE: "", "docs/Guide.md": "", ".github/setup.md": "" };
  const fix = (path, target) => findings(check, { ...files, [path]: `[a](${target})` })[0].fix;
  assert.match(fix(".github/CONTRIBUTING.md", ".github/setup.md"), /as "setup\.md": the path starts/);
  assert.match(fix(".github/CONTRIBUTING.md", "LICENSE"), /as "\.\.\/LICENSE": the path starts/);
  assert.match(fix(".github/CONTRIBUTING.md", "docs/Guide.md#a"), /as "\.\.\/docs\/Guide\.md"/);
  assert.match(fix(".github/CONTRIBUTING.md", "../docs/guide.md"), /as "\.\.\/docs\/Guide\.md": GitHub tells/);
  assert.match(
    fix(".github/CONTRIBUTING.md", "./LICENSE"),
    /as "\.\.\/LICENSE": the link is written for the folder above/,
  );
  assert.match(fix(".github/CONTRIBUTING.md", "./no.md"), /^Correct the path/);
  assert.match(fix("CONTRIBUTING.md", "no.md"), /^Correct the path/);
  assert.match(fix("CONTRIBUTING.md", "ada@example.com"), /as "mailto:ada@example\.com"/);
});
