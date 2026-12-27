import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/workflow-disabled-command.js";
import { findings, lines } from "../context.js";

const workflow = (...script) => {
  const commands = script.map((line) => `          ${line}`);
  return ["on: push", "jobs:", "  a:", "    steps:", "      - run: |", ...commands].join("\n");
};
const at = (...script) => lines(check, { ".github/workflows/a.yml": workflow(...script) });

test("commands that are disabled", () => {
  assert.deepEqual(at("date", 'echo "::set-env name=A::b"', "echo ::add-path::/opt/bin"), [7, 8]);
});

test("the fix names the right file", () => {
  const fix = (command) => findings(check, { ".github/workflows/a.yml": workflow(command) })[0].fix;
  assert.match(fix("echo ::set-env name=A::b"), /GITHUB_ENV/);
  assert.match(fix("echo ::add-path::/opt/bin"), /GITHUB_PATH/);
});

test("composite actions", () => {
  const text = "runs:\n  using: composite\n  steps:\n    - run: echo ::add-path::/a\n      shell: bash\n";
  assert.deepEqual(lines(check, { "action.yml": text }), [4]);
});

test("other commands and comments", () => {
  assert.deepEqual(at("echo ::set-output name=a::b", "echo ::warning::set-env", "# echo ::set-env name=A::b"), []);
  assert.deepEqual(at('echo "A=b" >> "$GITHUB_ENV"', "set-env name=A"), []);
});

test("a workflow that turns them on again", () => {
  const text = `env:\n  ACTIONS_ALLOW_UNSECURE_COMMANDS: true\n${workflow("echo ::set-env name=A::b")}`;
  assert.deepEqual(lines(check, { ".github/workflows/a.yml": text }), []);
});
