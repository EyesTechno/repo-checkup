import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/workflow-action-branch.js";
import { findings, lines } from "../context.js";

const PATH = ".github/workflows/a.yml";
const OWN = { "package.json": '{ "repository": "me/project" }' };
const workflow = (...uses) =>
  ["on: push", "jobs:", "  a:", "    steps:", ...uses.map((name) => `      - uses: ${name}`)].join("\n");
const at = (uses, others = OWN) => lines(check, { [PATH]: workflow(...[uses].flat()), ...others });

test("actions of others at a branch", () => {
  for (const uses of ["a/b@main", "a/b/c@master", "actions/checkout@HEAD", "a/b@refs/heads/dev"]) {
    assert.deepEqual(at(uses), [5], uses);
  }
});

test("versions, commits and actions of the same owner", () => {
  for (const uses of [
    "a/b@v1",
    "a/b@release/v1",
    "a/b@3d3c42e5aac5ba805825da76410c181273ba90b1",
    "Me/other@main",
    "./main",
  ]) {
    assert.deepEqual(at(uses), [], uses);
  }
  assert.deepEqual(at("dtolnay/rust-toolchain@master"), []);
});

test("one finding for each action", () => {
  const files = { [PATH]: workflow("a/b@main", "a/b@main", "c/d@main"), ...OWN };
  const found = findings(check, files);
  assert.deepEqual(
    found.map(({ line }) => line),
    [5, 7],
  );
  assert.match(found[0].message, /The same happens in line 6\.$/);
  assert.doesNotMatch(found[1].message, /The same happens/);
});

test("reusable workflows", () => {
  const text = "on: push\njobs:\n  a:\n    uses: a/b/.github/workflows/c.yml@main\n";
  assert.deepEqual(lines(check, { [PATH]: text, ...OWN }), [4]);
});

test("where the owner comes from", () => {
  const own = (path, text) =>
    at("me/b@main", { [path]: text }).length === 0 && at("a/b@main", { [path]: text }).length === 1;
  assert.ok(
    own("package.json", '{ "repository": { "type": "git", "url": "git+https://github.com/me/x.git" } }'),
  );
  assert.ok(own("go.mod", "module github.com/me/x\n"));
  assert.ok(own("Cargo.toml", 'repository = "https://github.com/me/x"\n'));
  assert.ok(own("pyproject.toml", 'Source = "https://github.com/me/x"\n'));
  assert.ok(own(".github/workflows/b.yml", "if: github.repository == 'me/x'"));
});

test("nothing if the owner is not known, or GitHub has a lockfile", () => {
  assert.deepEqual(at("a/b@main", {}), []);
  assert.deepEqual(at("a/b@main", { ...OWN, ".github/workflows/actions.lock": "" }), []);
});
