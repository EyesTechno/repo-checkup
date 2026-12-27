import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/workflow-unknown-output.js";
import { findings, lines } from "../context.js";

const at = (...text) => lines(check, { ".github/workflows/a.yml": ["on: push", "jobs:", ...text].join("\n") });

test("steps that are not there", () => {
  const text = [
    "  a:",
    "    outputs:",
    "      x: ${{ steps.build.outputs.x }}",
    "      y: ${{ steps.biuld.outputs.x }}",
    "    steps:",
    "      - id: Build",
    "        run: date",
    "      - if: steps.other.outcome == 'success'",
    "        run: |",
    "          date",
    "          echo ${{ steps['third'].outputs.x }} ${{ steps.build.outputs.x }}",
  ];
  assert.deepEqual(at(...text), [6, 10, 13]);
});

test("steps of other jobs do not count, and parallel ones do", () => {
  const other = ["  a:", "    steps:", "      - id: x", "  b:", "    steps:", "      - run: ${{ steps.x.outputs.y }}"];
  assert.deepEqual(at(...other), [8]);
  const parallel = [
    "  a:",
    "    steps:",
    "      - parallel:",
    "          - id: x",
    "      - run: ${{ steps.x.outcome }}",
  ];
  assert.deepEqual(at(...parallel), []);
});

test("jobs that are not in needs", () => {
  const text = [
    "  a:",
    "    outputs:",
    "      x: 1",
    "  b:",
    "    needs: a",
    "    if: needs.a.outputs.x",
    "  c:",
    "    needs: [b]",
    "    name: ${{ needs.a.outputs.x }}",
  ];
  assert.deepEqual(at(...text), [11]);
});

test("outputs that a job does not have", () => {
  const text = [
    "  a:",
    "    outputs:",
    "      x: 1",
    "  b:",
    "    uses: other/repo/.github/workflows/x.yml@v1",
    "  c:",
    "    needs: [a, b]",
    "    if: needs.a.outputs.y || needs.a.result || needs.b.outputs.y",
  ];
  assert.deepEqual(at(...text), [10]);
});

test("outputs of a workflow of this repository", () => {
  const shared = [
    "on:",
    "  workflow_call:",
    "    outputs:",
    "      ok:",
    "        value: ${{ jobs.a.outputs.x }}",
    "      wrong:",
    "        value: ${{ jobs.b.outputs.x }}",
    "jobs:",
    "  a:",
    "    outputs:",
    "      x: 1",
  ];
  const caller = [
    "on: push",
    "jobs:",
    "  a:",
    "    uses: ./.github/workflows/shared.yml",
    "  b:",
    "    needs: a",
    "    if: needs.a.outputs.ok && needs.a.outputs.nothing",
  ];
  const files = { ".github/workflows/shared.yml": shared.join("\n"), ".github/workflows/a.yml": caller.join("\n") };
  assert.deepEqual(
    findings(check, files).map(({ file, line }) => `${file}:${line}`),
    [".github/workflows/a.yml:7", ".github/workflows/shared.yml:7"],
  );
});

test("composite actions", () => {
  const text = [
    "outputs:",
    "  x:",
    "    value: ${{ steps.nothing.outputs.x }}",
    "runs:",
    "  using: composite",
    "  steps:",
    "    - id: a",
    "    - run: ${{ steps.a.outputs.x }}",
  ];
  assert.deepEqual(lines(check, { "action.yml": text.join("\n") }), [3]);
});

test("text that only looks like one", () => {
  const text = [
    "  a:",
    "    steps:",
    "      - run: echo steps.x.outputs.y ${{ 'steps.x.outputs.y' }} ${{ inputs.steps.x }}",
    "      - run: ${{ join(needs.*.result) }} ${{ toJSON(steps) }}",
  ];
  assert.deepEqual(at(...text), []);
});

test("the condition of a job also knows the jobs that its needs need", () => {
  const text = (...last) => [
    "  first:",
    "    outputs: { ok: yes }",
    "  second:",
    "    needs: first",
    "  third:",
    "    needs: [second]",
    "  fourth:",
    "    needs: third",
    ...last,
  ];
  // Seen in runs of electron/electron and python-poetry/poetry: these jobs do run.
  assert.deepEqual(at(...text("    if: needs.first.outputs.ok == 'yes'")), []);
  assert.deepEqual(at(...text("    if: needs.first.outputs.no == 'yes'")).length, 1, "an output that is not there");
  assert.deepEqual(at(...text("    env:", "      A: ${{ needs.first.outputs.ok }}")).length, 1);
  assert.deepEqual(at(...text("    steps:", "      - if: needs.first.outputs.ok", "        run: a")).length, 1);
  const circle = ["  a:", "    needs: b", "    if: needs.c.result", "  b:", "    needs: a"];
  assert.equal(at(...circle).length, 1, "it ends when they need each other");
});
