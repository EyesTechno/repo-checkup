import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/workflow-missing-lockfile.js";
import { findings, lines } from "../context.js";

const PATH = ".github/workflows/a.yml";
const CHECKOUT = "      - uses: actions/checkout@v7";
const workflow = (...steps) => ["on: push", "jobs:", "  a:", "    steps:", CHECKOUT, ...steps].join("\n");
const at = (steps, others = { "package.json": "{}" }) =>
  lines(check, { [PATH]: workflow(...steps), ...others });

test("npm ci with no lockfile", () => {
  assert.deepEqual(at(["      - run: npm ci"]), [6]);
  assert.deepEqual(
    at(["      - run: |", "          date", "          CI=1 npm ci --ignore-scripts && npm test"]),
    [8],
  );
});

test("npm ci with a lockfile", () => {
  const run = ["      - run: npm ci"];
  assert.deepEqual(at(run, { "package.json": "{}", "package-lock.json": "{}" }), []);
  assert.deepEqual(at(run, { "package.json": "{}", "npm-shrinkwrap.json": "{}" }), []);
});

test("the folder of the command", () => {
  const files = {
    "package.json": "{}",
    "package-lock.json": "{}",
    "web/package.json": "{}",
    "api/package.json": "{}",
    "api/package-lock.json": "{}",
  };
  delete files["package-lock.json"];
  assert.deepEqual(at(["      - run: npm ci", "        working-directory: ./web"], files), [6]);
  assert.deepEqual(at(["      - run: npm ci", "        working-directory: api/"], files), []);
  assert.deepEqual(at(["      - run: cd web && npm ci"], files), [6]);
  assert.deepEqual(at(["      - run: (cd web && date) && cd api && npm ci"], files), []);
  assert.deepEqual(at(["      - run: npm ci", "        working-directory: ${{ matrix.folder }}"], files), []);
  assert.deepEqual(at(['      - run: cd "$FOLDER" && npm ci'], files), []);
  assert.deepEqual(at(["      - run: npm ci --prefix web"], files), []);
});

test("a workspace uses the lockfile of the main folder", () => {
  const files = { "package.json": "{}", "package-lock.json": "{}", "web/package.json": "{}" };
  assert.deepEqual(at(["      - run: npm ci", "        working-directory: web"], files), []);
});

test("the cache of setup-node", () => {
  const setup = (cache, ...more) => [
    "      - uses: actions/setup-node@v6",
    "        with:",
    `          cache: ${cache}`,
    ...more,
  ];
  assert.deepEqual(at(setup("npm")), [8]);
  assert.deepEqual(at(setup("pnpm")), [8]);
  assert.deepEqual(at(setup("yarn"), { "yarn.lock": "" }), []);
  assert.deepEqual(at(setup("npm", "          cache-dependency-path: web/package-lock.json")), []);
  const files = { [PATH]: workflow(...setup("npm")), "web/package-lock.json": "{}" };
  assert.match(findings(check, files)[0].fix, /cache-dependency-path: web\/package-lock\.json/);
});

test("steps that bring or create the lockfile", () => {
  for (const before of [
    "run: npm install",
    "run: git checkout other",
    "uses: actions/download-artifact@v8",
    "uses: ./setup",
  ]) {
    assert.deepEqual(at([`      - ${before}`, "      - run: npm ci"]), [], before);
  }
});

test("files of another repository, or no files", () => {
  const files = (steps) => ({
    [PATH]: ["on: push", "jobs:", "  a:", "    steps:", ...steps].join("\n"),
    "package.json": "{}",
  });
  assert.deepEqual(lines(check, files(["      - run: npm ci"])), []);
  assert.deepEqual(
    lines(check, files([CHECKOUT, "        with: { repository: a/b }", "      - run: npm ci"])),
    [],
  );
  const shared = workflow("      - run: npm ci").replace("on: push", "on: workflow_call");
  assert.deepEqual(lines(check, { [PATH]: shared, "package.json": "{}" }), []);
  const caller = "on: push\njobs:\n  a:\n    uses: ./.github/workflows/a.yml\n";
  assert.deepEqual(
    lines(check, { [PATH]: shared, "package.json": "{}", ".github/workflows/b.yml": caller }),
    [6],
  );
});

test("text that is not a command", () => {
  assert.deepEqual(at(['      - run: echo "first; npm ci"']), []);
  assert.deepEqual(at(["      - run: |", "          cat << END", "          npm ci", "          END"]), []);
});
