import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/git-broken-link.js";
import { findings } from "../context.js";

const found = (path, target, ignores) =>
  findings(check, { "docs/guide.md": "", "a.md": "" }, [{ path, target, kind: "symlink" }], ignores);

test("links that lead nowhere", () => {
  assert.match(found("link", "gone.md")[0].message, /not in the repository/);
  assert.match(found("docs/link", "a.md")[0].message, /not in the repository/, "from the folder of the link");
  assert.match(found("docs/link", "../../a.md")[0].message, /outside/);
});

test("many links to another repository are one finding", () => {
  const links = ["bin/a", "bin/b", "bin/c"].map((path) => ({ path, target: `../../other/${path}`, kind: "symlink" }));
  const [first, ...others] = findings(check, { "a.md": "" }, links);
  assert.deepEqual(others, []);
  assert.equal(first.file, "bin/a");
  assert.match(first.message, /The same happens in bin\/b and bin\/c\.$/);
});

test("links to someone's computer, without showing the path", () => {
  for (const target of ["/Users/ana/a.md", "/home/ana/a.md", "C:\\Users\\ana\\a.md"]) {
    const [finding] = found("link", target);
    assert.match(finding.message, /someone's computer/);
    assert.doesNotMatch(JSON.stringify(finding), /ana/);
  }
});

test("a target that ends with a new line", () => {
  assert.match(found("link", "a.md\n")[0].message, /ends with a new line/);
});

test("links that are fine", () => {
  assert.deepEqual(found("link", "a.md"), []);
  assert.deepEqual(found("link", "./docs/"), []);
  assert.deepEqual(found("docs/link", "../a.md"), []);
  assert.deepEqual(found("docs/link", ".."), [], "the repository itself");
  assert.deepEqual(found("link", "/dev/null"), []);
  assert.deepEqual(found("test/link", "gone.md"), []);
  assert.deepEqual(found("link", null), [], "unknown target");
  assert.deepEqual(
    found("link", "dist/a.js", (path) => path === "dist/a.js"),
    [],
    "made by a build",
  );
});
