import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/go-local-replace.js";
import { findings } from "../context.js";

const found = (text, files = {}, ignores) => findings(check, { "app/go.mod": text, ...files }, [], ignores);

test("folders that are not in the repository", () => {
  assert.equal(found("module a\n\nreplace b => ../../b\n")[0].line, 3);
  assert.equal(found("replace (\n\tb v1.0.0 => ../b // local\n\tc => c.org/c v1.0.0\n)\n")[0].line, 2);
  const [finding, ...rest] = found("replace b => ../../b\nreplace c => ../../c\n");
  assert.match(finding.message, /^This module and 1 more are/);
  assert.deepEqual(rest, []);
  assert.equal(found("replace b => /home/ana/b").length, 1);
  assert.doesNotMatch(JSON.stringify(found("replace b => /home/ana/b")), /ana/);
  assert.equal(found('replace b => "C:/b"').length, 1);
});

test("folders that are in the repository", () => {
  assert.deepEqual(found("replace b => ../b", { "b/go.mod": "" }), []);
  assert.deepEqual(found("replace b => ../", { "go.mod": "" }), [], "the top of the repository");
  assert.deepEqual(
    found("replace b => ./made", {}, (path) => path === "app/made"),
    [],
  );
});

test("folders of the container where it is built, if a file that builds it names them", () => {
  const script = "docker run -v \"$PWD/b\":/b golang go build";
  assert.deepEqual(found("replace b => /b", { "build.sh": script }), []);
  assert.deepEqual(found("replace b => /b", { "app/Dockerfile": "FROM golang\nCOPY b /b\n" }), []);
  assert.equal(found("replace b => /b").length, 1);
  assert.equal(found("replace b => /b", { "build.sh": "cp a /b2" }).length, 1);
  assert.equal(found("replace b => /b", { "notes.txt": script }).length, 1);
  const home = "replace b => /home/ana/b";
  assert.equal(found(home, { "build.sh": "ls /home/ana/b" }).length, 1, "a folder of somebody");
});

test("other lines", () => {
  assert.deepEqual(found("replace b => c.org/b v1.0.0"), []);
  assert.deepEqual(found("// replace b => ../../b"), []);
  assert.deepEqual(found("require (\n\tb v1.0.0\n)"), []);
  assert.deepEqual(findings(check, { "testdata/go.mod": "replace b => ../../b" }), []);
});
