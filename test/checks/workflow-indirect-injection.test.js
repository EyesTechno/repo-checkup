import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/workflow-indirect-injection.js";
import { findings, lines } from "../context.js";

const PATH = ".github/workflows/a.yml";
const at = (...text) => lines(check, { [PATH]: ["on: [issues, pull_request]", ...text].join("\n") });

test("variables of the step, the job and the workflow", () => {
  const text = [
    "env:",
    "  BODY: ${{ github.event.issue.body }}",
    "jobs:",
    "  a:",
    "    env:",
    "      TITLE: 'New: ${{ github.event.issue.title }}'",
    "    steps:",
    "      - run: |",
    "          date",
    "          echo ${{ env.TITLE }}",
    "      - run: echo ${{ env.body }}",
    "      - uses: actions/github-script@v8",
    "        env:",
    "          LOGIN: ${{ github.head_ref }}",
    "        with:",
    "          script: console.log('${{ env.LOGIN }}')",
  ];
  assert.deepEqual(at(...text), [11, 12, 17]);
});

test("the closest variable is the one that counts", () => {
  const text = [
    "env:",
    "  TITLE: ${{ github.event.issue.title }}",
    "jobs:",
    "  a:",
    "    steps:",
    "      - run: echo ${{ env.TITLE }}",
    "        env:",
    "          TITLE: fixed",
  ];
  assert.deepEqual(at(...text), []);
});

test("uses that are safe", () => {
  const text = [
    "jobs:",
    "  a:",
    "    env:",
    "      TITLE: ${{ github.event.issue.title }}",
    "      NUMBER: ${{ github.event.issue.number }}",
    "    steps:",
    '      - run: echo "$TITLE" ${{ env.NUMBER }} ${{ env.OTHER }}',
    "      - run: echo ${{ env.TITLE == 'x' }} ${{ contains(env.TITLE, 'x') }}",
    "      - if: env.TITLE",
    "        run: date",
  ];
  assert.deepEqual(at(...text), []);
});

test("the message names both", () => {
  const text =
    "on: issues\nenv:\n  T: ${{ github.event.issue.title }}\njobs:\n  a:\n    steps:\n      - run: ${{ env.T }}\n";
  const [finding] = findings(check, { [PATH]: text });
  assert.match(finding.message, /github\.event\.issue\.title.*env\.T/);
  assert.match(finding.fix, /"\$T"/);
});
