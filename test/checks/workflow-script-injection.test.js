import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/workflow-script-injection.js";
import { findings, lines } from "../context.js";

const inRun = (expression) =>
  lines(check, {
    ".github/workflows/a.yml": `on: [issues, pull_request_target]\njobs:\n  a:\n    steps:\n      - run: |\n          date\n          echo "\${{ ${expression} }}"\n`,
  }).length === 1;

test("text that strangers write", () => {
  for (const expression of [
    "github.event.issue.title",
    "github.event.issue.title || github.event.comment.body",
    "GitHub.Head_Ref",
    "github.event['pull_request']['body']",
    "github.event.commits[0].message",
    "github.event.commits.*.author.name",
    "format('{0}', github.event.comment.body)",
    "github.event_name == 'push' && github.event.head_commit.message",
    "toJSON(github.event)",
    "toJSON( github )",
    "toJSON(github.event.issue.title)",
  ]) {
    assert.ok(inRun(expression), expression);
  }
});

test("values that they cannot choose, or that are not printed", () => {
  for (const expression of [
    "github.event.issue.number",
    "github.event.pull_request.head.sha",
    "github.sha",
    "inputs.title",
    "contains(github.event.issue.title, 'bug')",
    "startsWith(github.head_ref, 'fix/') && 'a' || 'b'",
    "github.head_ref == 'main'",
    "'main' != github.head_ref",
    "'github.head_ref'",
    "toJSON(github.event.issue.labels)",
    "toJSON(matrix)",
  ]) {
    assert.ok(!inRun(expression), expression);
  }
});

test("one finding for each place, with its line", () => {
  const steps = [
    "on: [issues, pull_request_target]",
    "jobs:",
    "  a:",
    "    steps:",
    "      - uses: actions/github-script@v8",
    "        with:",
    "          script: |",
    "            const a = 1",
    "            const b = `${{ github.event.issue.title }}`",
    '      - run: echo "${{ github.head_ref }} ${{ github.event.issue.body }}"',
  ];
  assert.deepEqual(lines(check, { ".github/workflows/a.yml": steps.join("\n") }), [9, 10, 10]);
});

test("composite actions", () => {
  const text =
    "runs:\n  using: composite\n  steps:\n    - run: echo ${{ github.head_ref }}\n      shell: bash\n";
  assert.deepEqual(lines(check, { "action.yml": text }), [4]);
});

test("other places are safe", () => {
  const text = [
    "on: issues",
    "jobs:",
    "  a:",
    "    if: github.event.issue.title",
    "    env:",
    "      TITLE: ${{ github.event.issue.title }}",
    "    steps:",
    '      - run: echo "$TITLE"',
    "      - uses: some/action@v1",
    "        with:",
    "          script: ${{ github.event.issue.title }}",
    "      - run: 1",
    "      - uses: 1",
  ];
  assert.deepEqual(findings(check, { ".github/workflows/a.yml": text.join("\n") }), []);
});

test("steps that run in parallel", () => {
  const text = [
    "on: issues",
    "jobs:",
    "  a:",
    "    steps:",
    "      - run: date",
    "      - parallel:",
    "          - run: date",
    '          - run: echo "${{ github.event.issue.title }}"',
  ];
  assert.deepEqual(lines(check, { ".github/workflows/a.yml": text.join("\n") }), [8]);
});

test("a quoted block is safe for JSON, but not for text with several lines", () => {
  const script = (expression, mark) => [
    "on: issues",
    "jobs:",
    "  a:",
    "    steps:",
    "      - run: |",
    `          cat > x.json << ${mark}`,
    `          \${{ ${expression} }}`,
    "          END",
    "          date",
  ];
  const at = (...args) => lines(check, { ".github/workflows/a.yml": script(...args).join("\n") });
  assert.deepEqual(at("toJSON(github)", "'END'"), []);
  assert.deepEqual(at("toJSON(github)", "END"), [7]);
  assert.deepEqual(at("github.event.issue.body", "'END'"), [7]);
});

test("github.head_ref is empty without a pull request", () => {
  const at = (on) =>
    lines(check, {
      ".github/workflows/a.yml": `on: ${on}\njobs:\n  a:\n    steps:\n      - run: echo \${{ github.head_ref || github.ref_name }}\n`,
    });
  assert.deepEqual(at("push"), []);
  assert.deepEqual(at("{ push: { branches: [main] }, workflow_dispatch: }"), []);
  for (const on of ["[push, pull_request]", "pull_request_target", "[push, workflow_call]"]) {
    assert.deepEqual(at(on), [5], on);
  }
});

test("workflows that strangers cannot start", () => {
  const at = (on) =>
    lines(check, {
      ".github/workflows/a.yml": `on: ${on}\njobs:\n  a:\n    steps:\n      - run: \${{ toJSON(github) }}\n`,
    });
  assert.deepEqual(at("[schedule, workflow_dispatch]"), []);
  assert.deepEqual(at("[schedule, issues]"), [5]);
  assert.deepEqual(at("workflow_call"), [5]);
});
