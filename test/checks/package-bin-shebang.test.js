import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/package-bin-shebang.js";
import { findings } from "../context.js";

const found = (manifest, files = {}, ignores) =>
  findings(check, { "package.json": JSON.stringify(manifest, null, 2), ...files }, [], ignores);

test("a command without the first line", () => {
  const [finding] = found({ name: "tool", bin: "./cli.js" }, { "cli.js": "import a;\n" });
  assert.equal(finding.file, "cli.js");
  assert.equal(finding.line, 1);
  assert.match(finding.message, /the command "tool"/);
  assert.match(found({ bin: { go: "bin/go" } }, { "bin/go": "x" })[0].message, /the command "go"/);
});

test("commands that are fine", () => {
  assert.deepEqual(found({ bin: "cli.js" }, { "cli.js": "#!/usr/bin/env node\nimport a;\n" }), []);
  assert.deepEqual(found({ bin: "cli.js" }), [], "another check looks for missing files");
  assert.deepEqual(found({ bin: "tool" }, { tool: null }), [], "a program that is not text");
  assert.deepEqual(found({ bin: "cli.ts" }, { "cli.ts": "x" }), []);
  assert.deepEqual(found({ bin: 3 }), []);
  const example = { "examples/a/package.json": '{ "bin": "a.js" }', "examples/a/a.js": "x" };
  assert.deepEqual(findings(check, example), []);
});

test("private packages of a project that does not use npm", () => {
  const files = { "cli.js": "x", "pnpm-lock.yaml": "" };
  assert.deepEqual(found({ private: true, bin: "cli.js" }, files), []);
  assert.equal(found({ bin: "cli.js" }, files).length, 1, "others can install it with npm");
  assert.equal(found({ private: true, bin: "cli.js" }, { "cli.js": "x" }).length, 1);
});
