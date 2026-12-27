import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/package-unknown-script.js";
import { findings } from "../context.js";

const found = (manifest, files = {}, ignores) =>
  findings(check, { "package.json": JSON.stringify(manifest, null, 2), ...files }, [], ignores);

const script = (text) => found({ scripts: { lint: "x", "lint:fix": "x", go: text } });

test("scripts that do not exist", () => {
  const [finding] = script("npm run build");
  assert.equal(finding.line, 5);
  assert.match(finding.message, /"go" runs "npm run build"/);
  assert.equal(script("npm run -s a && pnpm run b").length, 2);
  assert.equal(script('concurrently "npm run a" "npm run lint"').length, 1);
  assert.equal(script("npm run build -- --filter x").length, 1, "the options after -- are not for npm");
});

test("scripts that exist", () => {
  assert.deepEqual(script("npm run lint && npm run lint:fix -- --quiet"), []);
  assert.deepEqual(script("npm run env"), [], "npm has it");
});

test("scripts that are turned off", () => {
  const scripts = { "_old:build": "npm run gone", _shared: "x", go: "npm run _shared" };
  assert.deepEqual(found({ scripts }), []);
  assert.equal(found({ scripts: { ...scripts, go: "npm run _gone" } }).length, 1);
});

test("a script that starts with _ and another one runs is not turned off", () => {
  const scripts = { _shared: "npm run gone", go: "npm run _shared && node a.js" };
  assert.match(found({ scripts })[0].message, /^The script "_shared" runs "npm run gone"/);
});

test("scripts of another place, or that are not needed", () => {
  for (const text of [
    "npm run build --if-present",
    "npm run build -w app",
    "npm run build --workspaces",
    "npm run build --prefix app",
    "npm --prefix app run build",
    "cd app && npm run build",
    "docker exec app npm run build",
    "npm run build:$TARGET",
    "npm run",
    "yarn run eslint",
    "pnpm -r run build",
  ]) {
    assert.deepEqual(script(text), [], text);
  }
});
