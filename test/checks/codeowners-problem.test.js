import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/codeowners-problem.js";
import { covers } from "../../src/codeowners-helpers.js";
import { findings, lines } from "../context.js";

const files = { "src/a.js": "", "src/deep/b.js": "", "docs/a.md": "", "app/[id]/page.js": "" };
const of = (text) => findings(check, { ...files, CODEOWNERS: text });

test("owners that are not valid", () => {
  for (const owner of ["ada", "@org/team/more", "@", "https://github.com/ada"]) {
    const [{ message }] = of(`* @ada ${owner}\n`);
    assert.ok(message.includes(`"${owner}"`), owner);
  }
});

test("paths that are not valid", () => {
  assert.match(of("!src/a.js @ada\n")[0].message, /"!"/);
  assert.match(of("src/[ab].js @ada\n")[0].message, /"\[ \]"/);
});

test("paths that match nothing", () => {
  assert.deepEqual(lines(check, { ...files, CODEOWNERS: "# Owners\n\nlib/ @ada\n*.go @ada\n" }), [3, 4]);
  assert.match(of("/SRC/ @ada\n")[0].fix, /capital letters/);
});

test("lines that a later one replaces", () => {
  const [{ line, message }, ...rest] = of("/docs/ @ada\n* @bob\n");
  assert.equal(line, 1);
  assert.match(message, /Line 2 covers every file/);
  assert.deepEqual(rest, []);
});

test("a second file that nobody reads", () => {
  const found = findings(check, {
    ".github/CODEOWNERS": "* @ada",
    CODEOWNERS: "* @bob",
    "docs/CODEOWNERS": "",
  });
  assert.deepEqual(
    found.map(({ file }) => file),
    ["CODEOWNERS", "docs/CODEOWNERS"],
  );
});

test("lines that are right", () => {
  const text = [
    "* @ada @org/some.team ada@example.com # everybody",
    "/src/ @ada #comment",
    "src/a.js",
    "deep @ada",
    "**/deep @ada",
    "/docs/** @ada",
    "/app/[id]/ @ada",
    "/s*/deep/ @some_company",
  ].join("\r\n");
  assert.deepEqual(of(text), []);
  assert.deepEqual(findings(check, { CODEOWNERS: "/lib/ @ada" }, [{ path: "lib", kind: "submodule" }]), []);
  assert.deepEqual(findings(check, files), []);
});

test("patterns cover the same paths as on GitHub", () => {
  const cases = [
    ["*.js", ["a.js", "src/a.js"], ["a.jsx"]],
    ["docs/*", ["docs/a.md"], ["docs/build/a.md", "src/docs/a.md"]],
    ["apps/", ["apps/a", "src/apps/b/c"], ["apps"]],
    ["/docs/", ["docs/a/b"], ["src/docs/a"]],
    ["**/logs", ["logs/a", "build/logs/a", "a/b/logs"], ["logs2/a"]],
    ["/apps/github", ["apps/github", "apps/github/a"], ["apps/github2"]],
    ["src/**/a.js", ["src/a.js", "src/b/c/a.js"], ["a.js"]],
    ["a?.js", ["ab.js"], ["a.js", "a/.js"]],
    ["my\\ file.js", ["my file.js"], ["my"]],
    ["a\\*.js", ["a*.js"], ["ab.js"]],
  ];
  for (const [pattern, yes, no] of cases) {
    for (const path of yes) assert.ok(covers(pattern)(path), pattern);
    for (const path of no) assert.ok(!covers(pattern)(path), pattern);
  }
});

test("files made to take forever", { timeout: 20_000 }, () => {
  const long = { [`${"a".repeat(200)}`]: "", [`${"a/".repeat(100)}b`]: "" };
  for (const line of [
    `${"*a".repeat(20)}b @ada`,
    `${"**/a/".repeat(20)}c @ada`,
    `${"a".repeat(900_000)} @ada`,
    `${"**/*".repeat(200_000)}z @ada`,
    `${"[".repeat(900_000)} @ada`,
    `a ada@${".".repeat(900_000)}@`,
  ]) {
    assert.equal(findings(check, { ...long, CODEOWNERS: line }).length, 1, line.slice(0, 10));
  }
  assert.deepEqual(findings(check, { a: "", CODEOWNERS: "a\n".repeat(400_000) }), []);
});

test("says when a file is written as a folder", () => {
  const fix = (line) => findings(check, { "src/a.test.js": "", CODEOWNERS: line })[0].fix;
  assert.match(fix("/src/a*.js/ @ada"), /^Remove the \/ at the end/);
  assert.match(fix("/src/b*.js/ @ada"), /^Correct the path/);
});

test("names with * for files that a folder can have later", () => {
  assert.deepEqual(of("/src/go.* @ada\nsrc/deep/*.go @ada\n"), []);
  for (const line of ["/lib/go.* @ada", "/src/*.js/ @ada", "*.go @ada", "s*/no.js @ada", "src/no.js @ada"])
    assert.equal(of(line).length, 1, line);
  assert.match(of("/src/A*.js @ada")[0].fix, /capital letters/);
});
