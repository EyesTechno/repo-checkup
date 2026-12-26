import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/workflow-always-true-if.js";
import { lines } from "../context.js";

const isTrue = (condition) =>
  lines(check, {
    ".github/workflows/a.yml": `on: push\njobs:\n  a:\n    steps:\n      - run: date\n        if: ${condition}\n`,
  }).length === 1;

test("conditions that are a text", () => {
  for (const condition of [
    "${{ github.ref }} == 'refs/heads/main'",
    "${{ a }} && ${{ b }}",
    '"!${{ inputs.skip }}"',
    "github.actor != 'x' && ${{ inputs.run }}",
    "github.ref == 'refs/heads/${{ inputs.branch }}'",
    "contains('${{ inputs.names }}', 'a')",
  ]) {
    assert.ok(isTrue(condition), condition);
  }
});

test("conditions that work", () => {
  for (const condition of [
    "${{ github.ref == 'refs/heads/main' }}",
    "github.ref == 'refs/heads/main'",
    "${{ a && b }} ",
    "|\n          ${{ a &&\n          b }}",
    "${{ contains(a, '}}') }}",
    "contains(a, '${{')",
    "true",
  ]) {
    assert.ok(!isTrue(condition), condition);
  }
});

test("jobs and composite actions, with the line", () => {
  const job = "on: push\njobs:\n  a:\n    if: ${{ a }} || b\n    steps: []\n";
  assert.deepEqual(lines(check, { ".github/workflows/a.yml": job }), [4]);
  const action = "runs:\n  using: composite\n  steps:\n    - run: date\n      if: ${{ a }} || b\n";
  assert.deepEqual(lines(check, { "action.yml": action }), [5]);
});
