import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/workflow-untrusted-checkout.js";
import { findings, lines } from "../context.js";

const PATH = ".github/workflows/a.yml";
const SHA = "actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1";
const HEAD = "ref: ${{ github.event.pull_request.head.sha }}";

function workflow({
  on = "pull_request_target",
  top = "",
  job = "",
  uses = SHA,
  inputs = HEAD,
  then = "run: npm ci",
}) {
  const lines = [
    `on: ${on}`,
    top,
    "jobs:",
    "  a:",
    job,
    "    steps:",
    `      - uses: ${uses}`,
    "        with:",
  ];
  return [...lines, ...inputs.split("\n").map((line) => `          ${line}`), `      - ${then}`].join("\n");
}
const at = (options, others = {}) => lines(check, { [PATH]: workflow(options), ...others });

test("code of a pull request that runs with secrets", () => {
  assert.deepEqual(at({}), [7]);
  assert.deepEqual(at({ then: "run: ./build.sh" }), [7]);
  assert.deepEqual(at({ then: "uses: ./action" }), [7]);
  assert.deepEqual(at({ inputs: "ref: refs/pull/${{ github.event.number }}/merge" }), [7]);
  assert.deepEqual(at({ inputs: "repository: ${{ github.event.pull_request.head.repo.full_name }}" }), [7]);
  assert.deepEqual(
    at({ uses: "actions/checkout@v7", inputs: `${HEAD}\nallow-unsafe-pr-checkout: true` }),
    [7],
  );
});

test("versions that refuse it", () => {
  const message = (uses, inputs) =>
    findings(check, { [PATH]: workflow({ uses, inputs, then: "run: date" }) })[0]?.message ?? "";
  assert.match(message("actions/checkout@v7"), /refuses/);
  assert.match(message("actions/checkout@v7.0.1"), /refuses/);
  assert.match(message("actions/checkout@v4"), /refuses/);
  assert.match(message("actions/checkout@v4.4.0"), /refuses/);
  assert.equal(message("actions/checkout@v4.3.1"), "");
  assert.equal(message("actions/checkout@v1"), "");
  const allow = (value) => `${HEAD}\nallow-unsafe-pr-checkout: ${value}`;
  assert.equal(message("actions/checkout@v7", allow("${{ github.event_name == 'pull_request_target' }}")), "");
  assert.match(message("actions/checkout@v7", allow("false")), /refuses/);
});

test("nothing that runs it, or nothing to lose", () => {
  assert.deepEqual(at({ then: "run: cat README.md" }), []);
  assert.deepEqual(at({ then: "uses: actions/labeler@v6" }), []);
  assert.deepEqual(at({ top: "permissions: { contents: read }" }), []);
  assert.deepEqual(
    at({ top: "permissions: { contents: read }", then: "run: npm ci ${{ secrets.NPM }}" }),
    [7],
  );
});

test("jobs that somebody has to allow", () => {
  assert.deepEqual(at({ job: "    environment: preview" }), []);
  assert.deepEqual(at({ job: "    if: contains(github.event.pull_request.labels.*.name, 'safe')" }), []);
  assert.deepEqual(
    at({ job: "    if: github.event.pull_request.head.repo.full_name == github.repository" }),
    [],
  );
  assert.deepEqual(at({ job: "    if: github.event.action != 'closed'" }), [7]);
});

test("an earlier step or job that looks at who sends the pull request", () => {
  const IS_FORK = "${{ github.event.pull_request.head.repo.fork }}";
  const step = (earlier, condition = "steps.Gate.outputs.run == 'true'") => {
    const taken = `- id: gate\n        ${earlier}\n      - if: ${condition}\n        uses: ${SHA}`;
    return lines(check, { [PATH]: workflow({}).replace(`- uses: ${SHA}`, taken) });
  };
  assert.deepEqual(step(`run: ./gate.sh "${IS_FORK}"`), []);
  assert.deepEqual(step("run: gh pr view 1 --json isCrossRepository"), []);
  assert.deepEqual(step("run: gh api repos/a/b/collaborators/$NAME/permission"), []);
  assert.deepEqual(step("uses: dorny/paths-filter@v3"), [10], "it only looks at the files");
  assert.deepEqual(step(`run: echo "${IS_FORK}"`, "steps.other.outputs.run == 'true'"), [10]);

  const job = (run) => {
    const gate = `\n  gate:\n    steps:\n      - run: ${run}`;
    return lines(check, { [PATH]: workflow({ job: "    if: needs.gate.outputs.run" }) + gate });
  };
  assert.deepEqual(job(`echo "${IS_FORK}"`), []);
  assert.deepEqual(job("git diff --name-only"), [7]);
});

test("a job that is another workflow, which looks at who sends the pull request", () => {
  const found = (run, uses = "./.github/workflows/gate.yml") =>
    lines(check, {
      [PATH]: `${workflow({ job: "    if: needs.gate.outputs.run" })}\n  gate:\n    uses: ${uses}`,
      ".github/workflows/gate.yml": `on: workflow_call\njobs:\n  b:\n    steps:\n      - run: ${run}`,
    });
  assert.deepEqual(found("gh api repos/a/b/collaborators/$NAME/permission"), []);
  assert.deepEqual(found("git diff --name-only"), [7]);
  assert.deepEqual(found("gh api repos/a/b/collaborators/$NAME/permission", "a/b/.github/workflows/c.yml@v1"), [7]);
});

test("other events and other code", () => {
  assert.deepEqual(at({ on: "pull_request" }), []);
  assert.deepEqual(at({ inputs: "ref: main" }), []);
  assert.deepEqual(at({ inputs: "ref: ${{ github.event.pull_request.base.sha }}" }), []);
  // This is a branch of the repository itself, unless it also says the other repository.
  assert.deepEqual(at({ inputs: "ref: ${{ github.head_ref }}" }), []);
});

test("workflows that follow another one", () => {
  const options = {
    on: "{ workflow_run: { workflows: [Test] } }",
    inputs: "ref: ${{ github.event.workflow_run.head_sha }}",
  };
  const other = (on) => ({ ".github/workflows/test.yml": `name: Test\non: ${on}\n` });
  assert.deepEqual(at(options, other("[push, pull_request]")), [7]);
  assert.deepEqual(at(options, other("push")), []);
  assert.deepEqual(
    at({ ...options, job: "    if: github.event.workflow_run.event == 'push'" }, other("pull_request")),
    [],
  );
});
