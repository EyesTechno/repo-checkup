import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/git-submodule-without-url.js";
import { findings } from "../context.js";

const found = (text, path = "lib/one") =>
  findings(check, text === null ? {} : { ".gitmodules": text }, [{ path, kind: "submodule" }]);

test("a submodule that nobody declared", () => {
  assert.equal(found(null)[0].file, "lib/one");
  const other = '[submodule "two"]\n\tpath = lib/two\n\turl = https://example.com/two\n';
  assert.match(found(other)[0].message, /is not in/);
});

test("a submodule with no address", () => {
  const [finding] = found('[submodule "one"]\n\tpath = lib/one\n');
  assert.equal(finding.file, ".gitmodules");
  assert.equal(finding.line, 1);
});

test("submodules that are fine", () => {
  assert.deepEqual(found('[submodule "one"]\n\tpath = lib/one\n\turl = https://example.com/one\n'), []);
  assert.deepEqual(found('[submodule "one"]\r\n  url=../one.git\r\n  path="lib/one"\r\n'), []);
  assert.deepEqual(findings(check, { "a.md": "" }), []);
});
