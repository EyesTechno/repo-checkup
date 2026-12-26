import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/package-local-dependency.js";
import { findings } from "../context.js";

const found = (manifest, files = {}, ignores) =>
  findings(check, { "package.json": JSON.stringify(manifest, null, 2), ...files }, [], ignores);

test("dependencies outside the repository", () => {
  const [finding] = found({ dependencies: { a: "1.0.0", b: "file:../b" } });
  assert.equal(finding.line, 4);
  for (const value of ["link:../../b", "portal:/srv/b", "file:C:/b", "file:~/b", "../b", "/srv/b", "~/b"]) {
    assert.equal(found({ devDependencies: { b: value } }).length, 1, value);
  }
});

test("dependencies inside the repository", () => {
  assert.deepEqual(found({ dependencies: { a: "file:./a", b: "file:made-by-a-build" } }), []);
  assert.deepEqual(findings(check, { "app/package.json": '{ "dependencies": { "a": "file:../a" } }' }), []);
  assert.deepEqual(found({ dependencies: { a: "^1.0.0", b: "workspace:*" } }), []);
  const made = { "packages/test-utils/sdk/package.json": '{ "dependencies": { "a": "file:/srv/a" } }' };
  assert.deepEqual(findings(check, made), [], "packages made for tests");
  assert.deepEqual(found({ dependencies: { a: "./a", b: "owner/repo", c: "git+ssh://git@host/../a" } }), []);
});

test("lockfiles with a local registry", () => {
  const [finding, ...rest] = findings(check, {
    "yarn.lock": 'a:\n  resolved "http://localhost:4873/a.tgz"\nb:\n  resolved "http://localhost:4873/b"\n',
  });
  assert.equal(finding.line, 2);
  assert.match(finding.message, /^2 packages/);
  assert.deepEqual(rest, []);
  assert.equal(findings(check, { "a/package-lock.json": '"http://127.0.0.1:4873/a.tgz"' }).length, 1);
  assert.deepEqual(findings(check, { "yarn.lock": '"https://registry.npmjs.org/localhost/-/a.tgz"' }), []);
  assert.deepEqual(findings(check, { "test/yarn.lock": "http://localhost:4873/a.tgz" }), []);
});
