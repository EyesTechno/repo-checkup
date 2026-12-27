import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/workflow-unknown-input.js";
import { findings, lines } from "../context.js";

const PATH = ".github/workflows/a.yml";
const job = (...text) => ["jobs:", "  a:", "    steps:", ...text.map((line) => `      - run: ${line}`)];
const at = (on, ...text) => lines(check, { [PATH]: [...on, ...job(...text)].join("\n") });

test("inputs that a workflow does not have", () => {
  const on = ["on:", "  workflow_dispatch:", "    inputs:", "      Version:", "        type: string"];
  assert.deepEqual(at(on, "echo ${{ inputs.version }}", "echo ${{ inputs.verison }}"), [10]);
  assert.deepEqual(at(on, "echo ${{ github.event.inputs.tag || inputs['tag'] }}"), [9]);
  assert.deepEqual(at(["on: push"], "echo ${{ inputs.tag }}"), [5]);
});

test("inputs of any of its events", () => {
  const on = [
    "on:",
    "  workflow_call:",
    "    inputs:",
    "      a: { type: string }",
    "  workflow_dispatch:",
    "    inputs:",
    "      b:",
  ];
  assert.deepEqual(at(on, "echo ${{ inputs.a }} ${{ inputs.b }}"), []);
});

test("the fix has each name once, also if two events have it", () => {
  const inputs = ["    inputs:", "      a: { type: string }"];
  const on = ["on:", "  workflow_call:", ...inputs, "  workflow_dispatch:", ...inputs];
  const [{ fix }] = findings(check, { [PATH]: [...on, ...job("echo ${{ inputs.b }}")].join("\n") });
  assert.match(fix, /The ones here are: a\.$/);
});

test("composite actions", () => {
  const text = [
    "inputs:",
    "  a:",
    "    description: x",
    "runs:",
    "  using: composite",
    "  steps:",
    "    - if: inputs.b == 'true'",
    "      run: echo ${{ inputs.a }}",
    "outputs:",
    "  x:",
    "    value: ${{ inputs.c }}",
  ];
  const found = findings(check, { "action.yml": text.join("\n") });
  assert.deepEqual(
    found.map(({ line }) => line),
    [7, 11],
  );
  assert.match(found[0].message, /This action .*"b"/);
  assert.match(found[0].fix, /: a\.$/);
});

test("text that only looks like one", () => {
  assert.deepEqual(
    at(["on: push"], "echo inputs.x ${{ 'inputs.x' }} ${{ matrix.inputs.x }} ${{ toJSON(inputs) }}"),
    [],
  );
});

test("files made by a program", () => {
  const text = ["on: push", ...job("echo ${{ inputs.x }}")].join("\n");
  assert.deepEqual(lines(check, { ".github/workflows/a.lock.yml": text }), []);
});

test("a value to use instead makes it a note", () => {
  const found = (text) => findings(check, { [PATH]: ["on: workflow_dispatch", ...job(text)].join("\n") });
  const [finding, ...others] = found("echo ${{ inputs.dryRun || false }}");
  assert.equal(others.length, 0);
  assert.equal(finding.severity, "note");
  assert.match(finding.message, /"dryRun", so the value after "\|\|" is always used/);
  for (const text of ["inputs.a || inputs.a", "inputs.a && inputs.a || 1", "github.event.inputs.a == 1 || 2"]) {
    const all = found(`echo \${{ ${text} }}`);
    assert.deepEqual(
      all.map(({ severity }) => severity),
      ["error"],
      text,
    );
  }
});

test("a secret that is read as an input", () => {
  const on = ["on:", "  workflow_call:", "    secrets:", "      Mirror-url:", "        required: false"];
  const [{ severity, fix }] = findings(check, { [PATH]: [...on, ...job("${{ inputs.Mirror-url }}")].join("\n") });
  assert.equal(severity, "error");
  assert.match(fix, /secrets\.Mirror-url\./);
});

test("a name that is only shown makes it a note", () => {
  const text = [
    "name: Test",
    "run-name: Test ${{ inputs.a }}",
    "on: push",
    "jobs:",
    "  a:",
    "    name: go${{ inputs.a }}",
    "    environment:",
    "      name: ${{ inputs.a }}",
    "    steps:",
    "      - name: Install ${{ inputs.a }}",
    "        uses: actions/upload-artifact@v7",
    "        with:",
    "          name: ${{ inputs.a }}",
    "        env:",
    "          name: ${{ inputs.a }}",
  ];
  assert.deepEqual(
    findings(check, { [PATH]: text.join("\n") }).map(({ line, severity }) => [line, severity]),
    [
      [2, "note"],
      [6, "note"],
      [8, "error"],
      [10, "note"],
      [13, "error"],
      [15, "error"],
    ],
  );
});
