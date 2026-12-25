import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/python-local-requirement.js";
import { findings } from "../context.js";

const found = (text, path = "requirements.txt") => findings(check, { [path]: text });

test("folders of Conda and of people", () => {
  const all = found("a==1.0\nb @ file:///croot/b_1/work\nc[x] @ file:///home/ana/c\n");
  assert.equal(all.length, 1);
  assert.equal(all[0].line, 2);
  assert.match(all[0].message, /^"b" comes .* with 1 more\.$/);
  assert.doesNotMatch(all[0].message, /croot/);
  for (const text of [
    "-e file:///Users/ana/project",
    "a @ file:///C:/Users/ana/a",
    "a @ file:///tmp/build/80754af9/a_1/work",
    "a @ file:///home/conda/feedstock_root/build_artifacts/a_1/work",
    "a @ file:///opt/conda/conda-bld/a_1/work",
  ]) {
    assert.equal(found(text).length, 1, text);
  }
  assert.equal(found("a @ file:///croot/a", "requirements/dev.txt").length, 1);
});

test("lines that are fine", () => {
  for (const text of [
    "a==1.0",
    "a @ https://example.com/a.whl",
    "a @ file:///app/wheels/a.whl",
    "a @ file:./a",
    "-e .",
    "# a @ file:///croot/a",
  ]) {
    assert.deepEqual(found(text), [], text);
  }
  assert.deepEqual(found("a @ file:///croot/a", "tests/requirements.txt"), []);
});
