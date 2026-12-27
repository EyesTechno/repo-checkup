import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/action-old-node.js";
import { findings, lines } from "../context.js";

const at = (using) =>
  lines(check, { "x/action.yml": `name: x\nruns:\n  using: ${using}\n  main: index.js\n` });

test("versions that GitHub removed", () => {
  assert.deepEqual(at("node20"), [3]);
  assert.deepEqual(at("'node16'"), [3]);
  assert.deepEqual(at("Node12"), [3]);
});

test("the message names the version", () => {
  const [finding] = findings(check, { "action.yml": "runs:\n  using: node20\n" });
  assert.match(finding.message, /no longer has node20/);
});

test("other actions", () => {
  for (const using of ["node24", "composite", "docker", "20"]) assert.deepEqual(at(using), [], using);
  assert.deepEqual(lines(check, { "action.yml": "name: x\n" }), []);
});

test("actions that only a test reads", () => {
  const text = "runs:\n  using: node20\n";
  for (const path of ["src/fixtures/a/action.yml", "parser/__tests__/action.yml"])
    assert.deepEqual(findings(check, { [path]: text }), [], path);
  assert.equal(findings(check, { ".github/actions/test/action.yml": text }).length, 1);
});
