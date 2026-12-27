import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/workflow-removed-action-version.js";
import { lines } from "../context.js";

const fails = (uses) =>
  lines(check, {
    ".github/workflows/a.yml": `on: push\njobs:\n  a:\n    steps:\n      - name: x\n        uses: ${uses}\n`,
  }).length === 1;

test("versions that GitHub shut down", () => {
  for (const uses of [
    "actions/upload-artifact@v3",
    "Actions/Upload-Artifact@v2",
    "actions/download-artifact@v3.0.2",
    "actions/upload-pages-artifact@v2",
    "actions/deploy-pages@v3",
    "actions/cache@v2",
    "actions/cache/restore@v3.3.1",
    "actions/cache@v4.1.2",
  ]) {
    assert.ok(fails(uses), uses);
  }
});

test("versions that work, or that are not known", () => {
  for (const uses of [
    "actions/upload-artifact@v4",
    "actions/download-artifact@v8.0.1",
    "actions/upload-pages-artifact@v3",
    "actions/deploy-pages@v4",
    "actions/cache@v3",
    "actions/cache@v3.4.0",
    "actions/cache@v4",
    "actions/cache/save@v4.2.0",
    "actions/cache@v5.0.1",
    "actions/upload-artifact@main",
    "actions/upload-artifact@a8a3f3ad30e3422c9c7b888a15615d19a852ae32",
    "actions/checkout@v2",
    "other/upload-artifact@v2",
    "./upload-artifact@v2",
    "1",
  ]) {
    assert.ok(!fails(uses), uses);
  }
});

test("composite actions, with the line", () => {
  const text = "runs:\n  using: composite\n  steps:\n    - name: x\n      uses: actions/cache@v1\n";
  assert.deepEqual(lines(check, { "some/action.yml": text }), [5]);
});

test("jobs and steps that are turned off", () => {
  const workflow = (job, step) => [
    "on: push",
    "jobs:",
    "  a:",
    `    if: ${job}`,
    "    steps:",
    `      - if: ${step}`,
    "        uses: actions/cache@v2",
  ];
  const at = (job, step) => lines(check, { ".github/workflows/a.yml": workflow(job, step).join("\n") });
  assert.deepEqual(at("false", "true"), []);
  assert.deepEqual(at("true", "${{ false }}"), []);
  assert.deepEqual(at("true", "true"), [7]);
});
