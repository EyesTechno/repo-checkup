import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/workflow-env-file-injection.js";
import { findings, lines } from "../context.js";

const PATH = ".github/workflows/a.yml";
const at = (value, ...script) =>
  lines(check, {
    [PATH]: [
      "on: [issue_comment, pull_request]",
      "jobs:",
      "  a:",
      "    env:",
      `      TEXT: \${{ ${value} }}`,
      "    steps:",
      "      - run: |",
      ...script.map((line) => `          ${line}`),
    ].join("\n"),
  });

test("text with several lines saved in GITHUB_ENV", () => {
  for (const line of [
    'echo "BODY=$TEXT" >> "$GITHUB_ENV"',
    "echo BODY=${TEXT} >> $GITHUB_ENV",
    'printf "BODY=%s" "$TEXT" >> ${GITHUB_ENV}',
    'echo "BODY=$env:TEXT" >> $env:GITHUB_ENV',
  ]) {
    assert.deepEqual(at("github.event.comment.body", "date", line), [9], line);
  }
});

test("any text saved in GITHUB_PATH", () => {
  assert.deepEqual(at("github.head_ref", 'echo "/opt/$TEXT" >> "$GITHUB_PATH"'), [8]);
});

test("text that cannot add a line", () => {
  assert.deepEqual(at("github.event.issue.title", 'echo "TITLE=$TEXT" >> "$GITHUB_ENV"'), []);
  assert.deepEqual(at("github.event.issue.number", 'echo "/opt/$TEXT" >> "$GITHUB_PATH"'), []);
});

test("other files and other variables", () => {
  const body = "github.event.comment.body";
  assert.deepEqual(at(body, 'echo "$TEXT" >> notes.txt', 'echo "A=$TEXTS" >> "$GITHUB_ENV"'), []);
  assert.deepEqual(at(body, '# echo "A=$TEXT" >> "$GITHUB_ENV"', 'echo "A=b" >> "$GITHUB_ENV"'), []);
});

test("the message changes with the file", () => {
  const step = (line) =>
    [
      "on: issues",
      "jobs:",
      "  a:",
      "    steps:",
      '      - env: { T: "${{ github.event.issue.body }}" }',
      `        run: ${line}`,
    ].join("\n");
  const message = (line) => findings(check, { [PATH]: step(line) })[0].message;
  assert.match(message("echo A=$T >> $GITHUB_ENV"), /any variable/);
  assert.match(message("echo $T >> $GITHUB_PATH"), /programs/);
});
