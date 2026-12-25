import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/file-script-line-ends.js";
import { findings } from "../context.js";

const found = (path, text, more) => findings(check, { [path]: text }, [{ path, lineEnds: "crlf", ...more }]);

test("scripts with Windows line ends", () => {
  assert.equal(found("run.sh", "#!/bin/sh\r\n").length, 1);
  assert.equal(found("lib.bash", "a\r\n").length, 1);
  assert.equal(found("bin/tool", "#!/usr/bin/env python3\r\n", { executable: true }).length, 1);
});

test("what git stored counts, not what is on the disk", () => {
  assert.deepEqual(found("run.sh", "#!/bin/sh\r\n", { lineEnds: "lf" }), []);
  assert.equal(found("run.sh", "#!/bin/sh\n").length, 1);
});

test("files that are fine", () => {
  assert.deepEqual(found("run.bat", "@echo off\r\n"), []);
  assert.deepEqual(found("a.txt", "a\r\n", { executable: true }), [], "not a script");
  assert.deepEqual(found("tool.py", "#!/usr/bin/env python3\r\n"), [], "not marked as a program");
  assert.deepEqual(found("test/crlf.sh", "a\r\n"), []);
  assert.deepEqual(found("run.sh", "a\r\nb\n", { lineEnds: "mixed" }), []);
});
