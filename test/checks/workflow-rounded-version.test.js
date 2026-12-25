import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/workflow-rounded-version.js";
import { findings, lines } from "../context.js";

const step = (input) =>
  lines(check, {
    ".github/workflows/a.yml": `on: push\njobs:\n  a:\n    steps:\n      - uses: a/b@v1\n        with:\n          ${input}\n`,
  }).length === 1;

test("inputs that lose their last zero", () => {
  for (const input of ["python-version: 3.10", "go-version: 1.20", "node-version: 20.10", "ruby-version: 3.0"]) {
    assert.ok(step(input), input);
  }
});

test("inputs that are right", () => {
  for (const input of [
    'python-version: "3.10"',
    "python-version: 3.11",
    "python-version: 3.10.1",
    "node-version: 20.0",
    "node-version: 20",
    "go-version: 1.20.x",
    "ratio: 1.10",
    "python-version: ${{ matrix.python }}",
  ]) {
    assert.ok(!step(input), input);
  }
});

test("the matrix", () => {
  const text = [
    "on: push",
    "jobs:",
    "  a:",
    "    strategy:",
    "      matrix:",
    "        python: [3.9, 3.10]",
    '        go: ["1.20"]',
    "        timeout: [1.10]",
    "        include:",
    "          - python: 3.9",
    "          - php-version: 8.10",
    "  b:",
    "    strategy:",
    "      matrix: ${{ fromJSON(inputs.matrix) }}",
  ];
  const found = findings(check, { ".github/workflows/a.yml": text.join("\n") });
  assert.deepEqual(
    found.map(({ line }) => line),
    [6, 11],
  );
  assert.match(found[0].message, /3\.10 .* 3\.1\.$/);
  assert.match(found[0].fix, /"3\.10"/);
});

test("composite actions", () => {
  const text = "runs:\n  using: composite\n  steps:\n    - uses: a/b@v1\n      with:\n        python-version: 3.10\n";
  assert.deepEqual(lines(check, { "action.yml": text }), [6]);
});
