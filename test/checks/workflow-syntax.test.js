import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/workflow-syntax.js";
import { findings } from "../context.js";

const PATH = ".github/workflows/a.yml";
const at = (text) => findings(check, { [PATH]: text }).map(({ line, message }) => [line, message]);

test("YAML that cannot be read", () => {
  const [[line, message]] = at("on: push\njobs:\n  a:\n    steps: []\n   b: 1\n");
  assert.equal(line, 5);
  assert.match(message, /not valid YAML/);
  assert.match(at("on: push\njobs: {}\njobs: {}\n")[0][1], /unique/);
});

test("the message does not quote the file", () => {
  const [[, message]] = at('on: push\nenv:\n  A: "hunter2\njobs:\n');
  assert.doesNotMatch(message, /hunter2/);
});

test("missing parts", () => {
  assert.match(at("")[0][1], /empty/);
  assert.match(at("- a")[0][1], /empty/);
  assert.match(at("jobs:\n  a: {}\n")[0][1], /no "on"/);
  assert.match(at("on: push\n")[0][1], /has no "jobs"/);
  const [[line, message]] = at("on: push\njobs:\n#  a:\n#    runs-on: x\n");
  assert.equal(line, 2);
  assert.match(message, /Nothing is inside "jobs"/);
});

test("good workflows, and files that are not workflows", () => {
  assert.deepEqual(at("on:\n  push:\njobs:\n  a:\n    runs-on: x\n"), []);
  assert.deepEqual(at(null), [], "deleted or binary");
  assert.deepEqual(findings(check, { "other.yml": "a: [" }), []);
});
