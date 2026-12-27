import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/workflow-run-unknown-workflow.js";
import { findings, lines } from "../context.js";

const waiting = (workflows) => `on:\n  workflow_run:\n    workflows: ${workflows}\njobs: {}\n`;
const at = (workflows, others = {}) =>
  lines(check, { ".github/workflows/a.yml": waiting(workflows), ".github/workflows/b.yml": "name: Build", ...others });

test("names that no workflow has", () => {
  assert.deepEqual(at("[Test]"), [3]);
  assert.deepEqual(at("Test"), [3]);
  assert.deepEqual(at("[Test, Other]"), [3]);
  assert.deepEqual(at("[b.yml]"), [3]);
});

test("the message says if other events start it", () => {
  const message = (text) => findings(check, { ".github/workflows/a.yml": text })[0].message;
  const only = waiting("[Test]");
  assert.match(message(only), /so this one never starts\.$/);
  assert.match(message(only.replace("on:\n", "on:\n  push:\n")), /so only its other events start this one\.$/);
});

test("the fix gives the name when only the capital letters change", () => {
  const files = { ".github/workflows/a.yml": waiting("[build]"), ".github/workflows/b.yml": "name: Build" };
  assert.match(findings(check, files)[0].fix, /"Build"/);
});

test("names that exist", () => {
  assert.deepEqual(at("[Build]"), []);
  assert.deepEqual(at("[.github/workflows/c.yml]", { ".github/workflows/c.yml": "on: push" }), []);
});

test("others can be the names in another branch", () => {
  assert.deepEqual(at("[Build, Old build]"), []);
});

test("patterns and workflows that GitHub runs", () => {
  assert.deepEqual(at('["Bu*"]'), []);
  assert.deepEqual(at("[pages build and deployment]"), []);
  assert.deepEqual(at("[CodeQL]"), []);
});

test("nothing if a workflow cannot be read", () => {
  assert.deepEqual(at("[Test]", { ".github/workflows/c.yml": "name: [" }), []);
});
