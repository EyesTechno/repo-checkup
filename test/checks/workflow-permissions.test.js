import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/workflow-permissions.js";
import { findings, lines } from "../context.js";

const at = (text) => lines(check, { ".github/workflows/a.yml": text });

test("no permissions", () => {
  assert.deepEqual(at("on: push\njobs:\n  a:\n    runs-on: x\n  b:\n    runs-on: x\n"), [3]);
  const text = "on: push\njobs:\n  a:\n    permissions: {}\n  b:\n    runs-on: x\n";
  const [finding] = findings(check, { ".github/workflows/a.yml": text });
  assert.equal(finding.line, 5);
  assert.match(finding.message, /"b"/);
  assert.doesNotMatch(finding.message, /"a"/);
});

test("only write-all is a warning, because the default of a repository is not known", () => {
  const level = (text) => findings(check, { ".github/workflows/a.yml": text }).map(({ severity }) => severity);
  assert.deepEqual(level("on: push\njobs:\n  a:\n    runs-on: x\n"), ["note"]);
  assert.deepEqual(level("on: push\npermissions: write-all\njobs:\n  a:\n    runs-on: x\n"), ["warning"]);
});

test("many workflows without permissions are one finding, but each write-all has its own", () => {
  const names = ["a", "b", "c", "d", "e", "f", "g", "h"];
  const all = (text) => Object.fromEntries(names.map((name) => [`.github/workflows/${name}.yml`, text]));
  const text = "on: push\njobs:\n  a:\n    runs-on: x\n";
  const [first, ...others] = findings(check, all(text));
  assert.deepEqual(others, []);
  assert.equal(first.file, ".github/workflows/a.yml");
  assert.match(first.message, /The same happens in \.github\/workflows\/b\.yml:3, .* and 2 more places\.$/);
  assert.equal(findings(check, all(`permissions: write-all\n${text}`)).length, names.length);
});

test("write-all", () => {
  assert.deepEqual(at("on: push\npermissions: write-all\njobs:\n  a:\n    runs-on: x\n"), [2]);
  assert.deepEqual(at("on: push\npermissions: {}\njobs:\n  a:\n    permissions: write-all\n"), [5]);
});

test("limited permissions", () => {
  assert.deepEqual(at("on: push\npermissions:\n  contents: read\njobs:\n  a:\n    runs-on: x\n"), []);
  assert.deepEqual(at("on: push\npermissions: {}\njobs:\n  a:\n    runs-on: x\n"), []);
  assert.deepEqual(at("on: push\njobs:\n  a:\n    permissions:\n      contents: read\n"), []);
});

test("a reusable workflow gets them from its caller", () => {
  assert.deepEqual(at("on: workflow_call\njobs:\n  a:\n    runs-on: x\n"), []);
  assert.deepEqual(at("on: [workflow_call, push]\njobs:\n  a:\n    runs-on: x\n"), [3]);
});
