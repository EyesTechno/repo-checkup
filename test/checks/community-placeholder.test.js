import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/community-placeholder.js";
import { findings, lines } from "../context.js";

test("a code of conduct with nobody to write to", () => {
  const gaps = [
    "[INSERT CONTACT METHOD]",
    "[INSERT EMAIL ADDRESS]",
    "**[NOTE: describe your means of reporting here.]**",
  ];
  for (const gap of gaps) {
    const text = `# Code of conduct\n\nProblems may be reported at\n${gap}. All will be reviewed.\n`;
    assert.deepEqual(lines(check, { "CODE_OF_CONDUCT.md": text }), [4], gap);
  }
});

test("a security policy that is still the template", () => {
  const text = [
    "# Security Policy",
    "",
    "## Supported Versions",
    "",
    "Use this section to tell people about which versions of your project are",
    "currently being supported with security updates.",
    "",
    "## Reporting a Vulnerability",
    "",
    "Use this section to tell people how to report a vulnerability.",
    "",
  ].join("\n");
  assert.deepEqual(lines(check, { ".github/SECURITY.md": text }), [5], "only once");
  assert.deepEqual(lines(check, { "SECURITY.md": text.split("\n").slice(7).join("\n") }), [3]);
});

test("files that were filled in", () => {
  assert.deepEqual(findings(check, { "CODE_OF_CONDUCT.md": "Write to help@example.com.\n" }), []);
  assert.deepEqual(findings(check, { "SECURITY.md": "Only the last version gets fixes.\n" }), []);
  assert.deepEqual(findings(check, { "templates/CODE_OF_CONDUCT.md": "[INSERT CONTACT METHOD]" }), []);
  assert.deepEqual(findings(check, { "NOTES.md": "[INSERT CONTACT METHOD]" }), []);
});
