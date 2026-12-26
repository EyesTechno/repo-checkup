import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/workflow-unknown-npm-script.js";
import { findings, lines } from "../context.js";

const PATH = ".github/workflows/a.yml";
const PACKAGE = { "package.json": '{ "scripts": { "test": "x", "build:web": "x" } }' };
const workflow = (...steps) =>
  ["on: push", "jobs:", "  a:", "    steps:", "      - uses: actions/checkout@v7", ...steps].join("\n");
const at = (steps, files = PACKAGE) => lines(check, { [PATH]: workflow(...[steps].flat()), ...files });

test("scripts that do not exist", () => {
  assert.deepEqual(at("      - run: npm run build"), [6]);
  assert.deepEqual(at("      - run: npm test", { "package.json": "{}" }), [6]);
  assert.deepEqual(at(["      - run: |", "          npm test", "          CI=1 npm run lint -- --fix"]), [8]);
});

test("scripts that exist", () => {
  assert.deepEqual(at(["      - run: npm test && npm run build:web", "      - run: npm run"]), []);
});

test("scripts that npm has", () => {
  assert.deepEqual(at("      - run: npm run env"), []);
  assert.deepEqual(at("      - run: npm run start"), [6]);
  assert.deepEqual(at("      - run: npm run start", { ...PACKAGE, "server.js": "" }), []);
});

test("options before the name", () => {
  for (const option of ["-s", "--silent", "--loglevel=error"]) {
    assert.deepEqual(at(`      - run: npm run ${option} build:web`), [], option);
    assert.deepEqual(at(`      - run: npm run ${option} build`), [6], option);
  }
  for (const option of [
    "--if-present",
    "--workspace=web",
    "-w web",
    "--prefix web",
    "-ws",
    "--loglevel error",
  ]) {
    assert.deepEqual(at(`      - run: npm run ${option} build`), [], option);
  }
});

test("names that are only known when it runs", () => {
  for (const name of ["build:${{ matrix.target }}", "build:$TARGET", "$NAME", "build:*"]) {
    assert.deepEqual(at(`      - run: npm run ${name}`), [], name);
  }
});

test("options that change where it runs", () => {
  for (const command of [
    "npm run x --if-present",
    "npm run x -w web",
    "npm run x --workspace=web",
    "npm --prefix web run x",
  ]) {
    assert.deepEqual(at(`      - run: ${command}`), [], command);
  }
  assert.deepEqual(at(["      - run: |", "          npm run x \\", "            --workspace=web"]), []);
  assert.deepEqual(at(["      - run: >", "          npm run x", "          --workspace=web"]), []);
  assert.deepEqual(at("      - run: npm run x -- -w web"), [6]);
});

test("the folder of the command", () => {
  const files = { ...PACKAGE, "web/package.json": '{ "scripts": { "dev": "x" } }', "web/src/a.js": "" };
  assert.deepEqual(at(["      - run: npm run dev", "        working-directory: web/src"], files), []);
  assert.deepEqual(at("      - run: cd web && npm run dev", files), []);
  assert.deepEqual(at("      - run: cd web && npm run build:web", files), [6]);
  assert.deepEqual(at("      - run: npm run dev", files), [6]);
});

test("text that is not a command", () => {
  assert.deepEqual(at('      - run: docker run app bash -c "npm ci ; npm run x"'), []);
  assert.deepEqual(at('      - run: echo "first; npm run x"'), []);
  assert.deepEqual(at("      - run: '# npm run x'"), []);
});

test("files that can be different", () => {
  assert.deepEqual(at(["      - run: git checkout old", "      - run: npm run x"]), []);
  assert.deepEqual(at("      - run: npm run x", {}), []);
  assert.deepEqual(at("      - run: npm run x", { "package.json": "{" }), []);
});

test("the message and the fix name what there is", () => {
  const [finding] = findings(check, { [PATH]: workflow("      - run: npm run build"), ...PACKAGE });
  assert.match(finding.message, /^package\.json .*"build"/);
  assert.match(finding.fix, /test, build:web/);
});
