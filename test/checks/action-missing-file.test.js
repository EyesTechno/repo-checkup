import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/action-missing-file.js";
import { findings, lines } from "../context.js";

const at = (runs, others = {}, path = "action.yml") =>
  lines(check, { [path]: `runs:\n  ${runs.join("\n  ")}\n`, ...others });

test("files that are not in git", () => {
  assert.deepEqual(at(["using: node24", "main: index.js"]), [3]);
  assert.deepEqual(at(["using: node24", "main: dist/index.js", "post: dist/end.js"], { "dist/index.js": "" }), [4]);
  assert.deepEqual(at(["using: docker", "image: Dockerfile"]), [3]);
});

test("paths start at the folder of the action", () => {
  const files = { "build/index.js": "", "shared/end.js": "" };
  const runs = ["using: node24", "main: index.js", "post: ../shared/end.js"];
  assert.deepEqual(at(runs, files, "build/action.yml"), []);
  const [finding] = findings(check, { "build/action.yml": "runs:\n  using: node24\n  main: main.js\n" });
  assert.match(finding.message, /"build\/main\.js"/);
});

test("a folder that is only in the releases", () => {
  assert.deepEqual(at(["using: node24", "main: lib/index.js"], { "src/index.ts": "" }), []);
});

test("other actions", () => {
  assert.deepEqual(at(["using: docker", "image: docker://alpine:3"]), []);
  assert.deepEqual(at(["using: composite", "main: x.js"]), []);
  assert.deepEqual(at(["main: x.js"]), []);
  assert.deepEqual(lines(check, { "action.yml": "runs: 1\n" }), []);
});
