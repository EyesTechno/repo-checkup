import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/workflow-bot-actor.js";
import { findings, lines } from "../context.js";

const at = (condition, on = "pull_request_target") =>
  lines(check, {
    ".github/workflows/a.yml": `on: ${on}\njobs:\n  a:\n    if: ${condition}\n    steps: []\n`,
  });

test("conditions that trust the last actor", () => {
  assert.deepEqual(at("github.actor == 'dependabot[bot]'"), [4]);
  assert.deepEqual(at("${{ github.triggering_actor == 'renovate[bot]' }}"), [4]);
  const step = [
    "on: pull_request_target",
    "jobs:",
    "  a:",
    "    steps:",
    "      - if: github.actor == 'dependabot[bot]'",
    "        run: date",
  ].join("\n");
  const [finding] = findings(check, { ".github/workflows/a.yml": step });
  assert.equal(finding.line, 5);
  assert.match(finding.fix, /user\.login == 'dependabot\[bot\]'/);
});

test("conditions that are right", () => {
  assert.deepEqual(at("github.event.pull_request.user.login == 'dependabot[bot]'"), []);
  assert.deepEqual(
    at("github.actor == 'dependabot[bot]' && github.event.pull_request.user.login == 'dependabot[bot]'"),
    [],
  );
  assert.deepEqual(at("github.actor != 'dependabot[bot]'"), []);
  assert.deepEqual(at("github.actor == 'someone'"), []);
});

test("conditions that leave out forks", () => {
  const bot = "github.actor == 'dependabot[bot]'";
  const head = "github.event.pull_request.head.repo.full_name";
  assert.deepEqual(at(`${bot} && ${head} == github.repository`), []);
  assert.deepEqual(at(`${bot} && ${head} == 'ana/app'`), []);
  assert.deepEqual(at(`${bot} || ${head} == github.repository`), [4]);
});

test("events without the secrets of the repository", () => {
  assert.deepEqual(at("github.actor == 'dependabot[bot]'", "pull_request"), []);
});
