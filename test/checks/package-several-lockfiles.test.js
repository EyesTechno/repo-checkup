import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/package-several-lockfiles.js";
import { findings } from "../context.js";

const found = (...paths) => findings(check, Object.fromEntries(paths.map((path) => [path, ""])));

test("lockfiles of several package managers in a folder", () => {
  const [finding, ...rest] = found("package-lock.json", "yarn.lock", "docs/pnpm-lock.yaml");
  assert.match(finding.message, /npm and Yarn/);
  assert.deepEqual(rest, []);
  assert.equal(found("app/bun.lock", "app/package-lock.json").length, 1);
});

test("folders that are fine", () => {
  assert.deepEqual(found("package-lock.json", "docs/yarn.lock"), []);
  assert.deepEqual(found("package-lock.json", "npm-shrinkwrap.json"), [], "both are of npm");
  assert.deepEqual(found("bun.lockb", "yarn.lock"), [], "Bun can write both");
  assert.deepEqual(found("test/fixtures/yarn.lock", "test/fixtures/package-lock.json"), []);
});
