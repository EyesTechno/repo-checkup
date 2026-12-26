import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/workflow-path-never-matches.js";
import { findings, lines } from "../context.js";

const at = (pattern, filter = "paths") =>
  findings(check, {
    ".github/workflows/a.yml": `on:\n  push:\n    ${filter}:\n      - src/**\n      - "${pattern}"\n`,
  });

test("patterns that cannot match", () => {
  for (const [pattern, fixed] of [
    ["/docs/**", "docs/**"],
    ["./docs/**", "docs/**"],
    ["!/docs/**", "!docs/**"],
    ["docs//a.md", "docs/a.md"],
    ["docs/./a.md", "docs/a.md"],
  ]) {
    const [finding] = at(pattern);
    assert.equal(finding?.line, 5, pattern);
    assert.equal(finding.fix, `Write it as "${fixed}".`);
  }
  assert.match(at("../docs/**")[0].fix, /without "\.\."/);
  assert.equal(at("/docs/**", "paths-ignore").length, 1);
});

test("patterns that can", () => {
  for (const pattern of [
    "docs/**",
    "**/docs/*",
    ".github/**",
    "*.md",
    "!docs/a.md",
    "a..b/c",
    "docs/.hidden",
  ]) {
    assert.deepEqual(at(pattern), [], pattern);
  }
});

test("other events and filters", () => {
  const text = "on:\n  push:\n    branches: [/main]\n  pull_request:\n  issues: [opened]\n";
  assert.deepEqual(lines(check, { ".github/workflows/a.yml": text }), []);
  assert.deepEqual(lines(check, { ".github/workflows/a.yml": "on: push\n" }), []);
});
