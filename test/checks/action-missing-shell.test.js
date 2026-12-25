import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/action-missing-shell.js";
import { lines } from "../context.js";

const at = (using, ...steps) =>
  lines(check, { "x/action.yml": ["runs:", `  using: ${using}`, "  steps:", ...steps].join("\n") });

test("steps with no shell", () => {
  assert.deepEqual(at("composite", "    - name: a", "      run: date", "    - run: date", "      shell: bash"), [5]);
});

test("steps that do not need it", () => {
  assert.deepEqual(at("Composite", "    - uses: a/b@v1", "    - run: date", "      shell: ${{ inputs.shell }}"), []);
  assert.deepEqual(at("node24", "    - run: date"), []);
});

test("workflows have a default", () => {
  const text = "on: push\njobs:\n  a:\n    steps:\n      - run: date\n";
  assert.deepEqual(lines(check, { ".github/workflows/action.yml": text }), []);
});
