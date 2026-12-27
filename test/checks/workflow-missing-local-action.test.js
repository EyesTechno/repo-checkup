import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/workflow-missing-local-action.js";
import { findings, lines } from "../context.js";

const PATH = ".github/workflows/a.yml";
const CHECKOUT = "      - uses: actions/checkout@v7";
const at = (steps, others = {}) =>
  lines(check, { [PATH]: ["on: push", "jobs:", "  a:", "    steps:", ...steps].join("\n"), ...others });

test("actions that are not there", () => {
  assert.deepEqual(at([CHECKOUT, "      - uses: ./.github/actions/build"]), [6]);
  assert.deepEqual(at([CHECKOUT, "      - uses: ./build"], { "build/index.js": "" }), [6]);
  assert.deepEqual(at([CHECKOUT, "      - uses: ./"]), [6]);
  assert.deepEqual(at(["      - uses: $/build"]), [5]);
});

test("actions that are there", () => {
  const files = { "build/action.yaml": "", "other/Dockerfile": "", "action.yml": "" };
  assert.deepEqual(
    at([CHECKOUT, "      - uses: ./build/", "      - uses: ./other", "      - uses: ./"], files),
    [],
  );
  assert.deepEqual(at(["      - uses: $/build", "      - uses: $/"], files), []);
});

test("jobs with other files", () => {
  const build = "      - uses: ./build";
  assert.deepEqual(at([build]), []);
  assert.deepEqual(at([CHECKOUT, "        with: { repository: a/b }", build]), []);
  assert.deepEqual(at([CHECKOUT, "        with: { path: x }", build]), []);
  assert.deepEqual(at([CHECKOUT, CHECKOUT, build]), []);
  assert.deepEqual(at([CHECKOUT, "        with: { fetch-depth: 0 }", build]), [7]);
});

test("steps before that bring the action", () => {
  const build = "      - uses: ./.shared/build";
  for (const run of ["git clone https://github.com/a/b .shared", "cp -r tools/shared .shared"]) {
    assert.deepEqual(at([CHECKOUT, `      - run: ${run}`, build]), [], run);
  }
  assert.deepEqual(at([CHECKOUT, build, "      - run: git clone https://github.com/a/b .shared"]), [6]);
  assert.deepEqual(at([CHECKOUT, "      - run: npm ci", build]), [7]);
});

test("a commit after $/", () => {
  const text = "on: push\njobs:\n  a:\n    steps:\n      - uses: $/build@v1\n";
  const [finding] = findings(check, { [PATH]: text, "build/action.yml": "" });
  assert.match(finding.message, /same commit/);
});

test("reusable workflows", () => {
  const job = (uses) => lines(check, { [PATH]: `on: push\njobs:\n  a:\n    uses: ${uses}\n` });
  assert.deepEqual(job("./.github/workflows/b.yml"), [4]);
  assert.deepEqual(job("$/.github/workflows/b.yml"), [4]);
  assert.deepEqual(job("./.github/workflows/a.yml"), []);
  assert.deepEqual(job("other/repo/.github/workflows/b.yml@v1"), []);
});

test("composite actions only when the path is exact", () => {
  const action = (uses) =>
    lines(check, { "action.yml": `runs:\n  using: composite\n  steps:\n    - uses: ${uses}\n` });
  assert.deepEqual(action("$/build"), [4]);
  assert.deepEqual(action("./build"), []);
});

test("an action that npm installs", () => {
  const steps = (uses) => [
    "on: push",
    "jobs:",
    "  a:",
    "    steps:",
    "      - uses: actions/checkout@v7",
    "      - run: npm ci",
    `      - uses: ${uses}`,
  ];
  const at = (uses) => lines(check, { ".github/workflows/a.yml": steps(uses).join("\n") });
  assert.deepEqual(at("./node_modules/@owner/deploy"), []);
  assert.deepEqual(at("./deploy"), [7]);
});
