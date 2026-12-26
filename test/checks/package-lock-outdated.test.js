import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/package-lock-outdated.js";
import { findings } from "../context.js";

function found(manifest, packages, files = {}) {
  const text = JSON.stringify({ lockfileVersion: 3, packages: { "": {}, ...packages } });
  return findings(check, {
    "package.json": JSON.stringify(manifest, null, 2),
    "package-lock.json": text,
    ...files,
  });
}

const ms = (version) => ({ "node_modules/ms": { version } });

test("a dependency that is not in the lockfile", () => {
  const [finding] = found({ name: "a", dependencies: { ms: "^2.1.0", other: "1.0.0" } }, ms("2.1.3"));
  assert.equal(finding.file, "package.json");
  assert.equal(finding.line, 5);
  assert.match(finding.message, /^"other" is not in the lockfile\./);
  assert.equal(found({ optionalDependencies: { ms: "2.1.0" } }, {}).length, 1);
});

test("a version outside the range", () => {
  const [finding] = found({ devDependencies: { ms: "3.x" } }, ms("2.1.3"));
  assert.match(finding.message, /"ms" is 2\.1\.3 in the lockfile, but package\.json asks for 3\.x/);
});

test("npm accepts another range if the version is inside it", () => {
  assert.deepEqual(found({ dependencies: { ms: "^2.1.1" } }, ms("2.1.3")), []);
  assert.deepEqual(found({}, ms("2.1.3")), [], "a dependency that was removed");
});

test("a dependency in several lists", () => {
  const [dependencies, devDependencies, optionalDependencies] = ["^3.0.0", "^2.0.0", "^1.0.0"].map((ms) => ({
    ms,
  }));
  assert.deepEqual(found({ dependencies, devDependencies }, ms("2.1.3")), []);
  assert.deepEqual(found({ dependencies, optionalDependencies }, ms("1.0.0")), []);
  assert.deepEqual(found({ devDependencies, optionalDependencies }, ms("2.1.3")), []);
  assert.equal(found({ dependencies, devDependencies }, ms("3.0.0")).length, 1);
});

test("what is not clear is left out", () => {
  assert.deepEqual(found({ dependencies: { ms: "latest" } }, ms("2.1.3")), []);
  assert.deepEqual(found({ dependencies: { ms: "3.0.0" }, overrides: { ms: "2.1.3" } }, ms("2.1.3")), []);
  assert.deepEqual(found({ dependencies: { ms: "file:ms" } }, { "node_modules/ms": { link: true } }), []);
  assert.deepEqual(found({ peerDependencies: { ms: "1.0.0" } }, {}), []);
  for (const lock of ['{ "dependencies": {} }', "{"]) {
    assert.deepEqual(found({ dependencies: { ms: "1.0.0" } }, {}, { "package-lock.json": lock }), [], lock);
  }
});

test("workspaces", () => {
  const member = { "packages/a/package.json": '{ "dependencies": { "ms": "^1.0.0" } }' };
  const [finding] = found({ workspaces: ["packages/*"] }, { "packages/a": {}, ...ms("2.1.3") }, member);
  assert.equal(finding.file, "packages/a/package.json");
  const own = { "packages/a": {}, ...ms("2.1.3"), "packages/a/node_modules/ms": { version: "1.0.0" } };
  assert.deepEqual(found({ workspaces: ["packages/*"] }, own, member), []);
});

test("npm-shrinkwrap.json comes before package-lock.json", () => {
  const shrinkwrap = JSON.stringify({ packages: { "": {}, ...ms("2.1.3") } });
  assert.deepEqual(found({ dependencies: { ms: "^2.0.0" } }, {}, { "npm-shrinkwrap.json": shrinkwrap }), []);
});
