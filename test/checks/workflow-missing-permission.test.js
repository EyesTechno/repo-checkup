import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/workflow-missing-permission.js";
import { findings, lines } from "../context.js";

const PATH = ".github/workflows/a.yml";
const workflow = (permissions, uses, extra = "") =>
  `on: push\npermissions: ${permissions}\njobs:\n  a:\n    steps:\n      - uses: ${uses}\n${extra}`;
const fails = (...args) => lines(check, { [PATH]: workflow(...args) }).length === 1;

test("permissions that are missing", () => {
  assert.ok(fails("{ contents: read }", "actions/deploy-pages@v4"));
  assert.ok(fails("{ pages: write }", "actions/deploy-pages@v4"));
  assert.ok(fails("{}", "github/codeql-action/analyze@v4"));
  assert.ok(fails("read-all", "softprops/action-gh-release@v2"));
  assert.ok(fails("{ contents: read }", "pypa/gh-action-pypi-publish@release/v1"));
  assert.ok(fails("{ contents: write }", "peter-evans/create-pull-request@v7"));
});

test("permissions that are enough or not known", () => {
  assert.ok(!fails("{ pages: write, id-token: write }", "actions/deploy-pages@v4"));
  assert.ok(!fails("write-all", "actions/deploy-pages@v4"));
  assert.ok(!fails("", "actions/deploy-pages@v4"));
  assert.ok(!fails("{}", "github/codeql-action/init@v4"));
  assert.ok(!fails("{}", "actions/checkout@v7"));
});

test("steps with another token or that do not need it", () => {
  const input = (line) => `        with:\n          ${line}\n`;
  const release = "softprops/action-gh-release@v2";
  assert.ok(!fails("{}", release, input("token: ${{ secrets.RELEASE }}")));
  assert.ok(fails("{}", release, input("token: ${{ github.token }}")));
  assert.ok(!fails("{}", "pypa/gh-action-pypi-publish@v1", input("password: ${{ secrets.PYPI }}")));
  assert.ok(!fails("{}", "github/codeql-action/analyze@v4", input("upload: never")));
  assert.ok(!fails("{}", "peaceiris/actions-gh-pages@v4", input("deploy_key: ${{ secrets.KEY }}")));
});

test("action-gh-release ignores the variable GITHUB_TOKEN since v2.5.3", () => {
  const env = "        env:\n          GITHUB_TOKEN: ${{ secrets.RELEASE }}\n";
  const at = (ref, extra = "") => fails("{}", `softprops/action-gh-release@${ref}`, env + extra);
  for (const ref of ["v2", "v2.5.3", "v2.6.0", "v3"]) assert.ok(at(ref), ref);
  for (const ref of ["v1", "v2.0.0", "v2.5.2", "master", "a".repeat(40)]) assert.ok(!at(ref), ref);
  assert.ok(!at("v2", "        with:\n          token: ${{ secrets.RELEASE }}\n"));
  assert.ok(!at("v2", '        with:\n          token: ""\n'), "then it reads the variable");
});

test("the ones of the job replace the ones of the workflow", () => {
  const text = [
    "on: push",
    "permissions: { pages: write, id-token: write }",
    "jobs:",
    "  a:",
    "    permissions: { pages: write }",
    "    steps:",
    "      - uses: actions/deploy-pages@v4",
  ];
  const [finding] = findings(check, { [PATH]: text.join("\n") });
  assert.equal(finding.line, 7);
  assert.match(finding.message, /"id-token: write"/);
  assert.doesNotMatch(finding.message, /"pages: write"/);
});

test("jobs and steps that are turned off", () => {
  const step = "actions/deploy-pages@v4";
  assert.ok(!fails("{}", step, "        if: false\n"));
  assert.ok(!fails("{}", step, "    if: ${{ false }}\n"));
  assert.ok(fails("{}", step, "    if: always()\n"));
});
