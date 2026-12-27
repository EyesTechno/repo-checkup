import assert from "node:assert/strict";
import test from "node:test";
import { parseConfig } from "../src/config.js";
import { matcher } from "../src/glob.js";
import { ignoreComments, ignoredBy } from "../src/ignore.js";
import { links } from "../src/markdown.js";
import { satisfies } from "../src/package-helpers.js";
import { reaches, runChecks } from "../src/run.js";
import { steps, triggers } from "../src/workflow.js";
import { parseJson, parseYaml } from "../src/yaml.js";
import { contextOf } from "./context.js";

test("globs", () => {
  const match = (glob, path) => matcher([glob])(path);
  assert.ok(match("**/action.{yml,yaml}", "action.yml"));
  assert.ok(match("**/action.{yml,yaml}", "a/b/action.yaml"));
  assert.ok(!match("**/action.yml", "reaction.yml"));
  assert.ok(match(".github/workflows/*.yml", ".github/workflows/a.yml"));
  assert.ok(!match(".github/workflows/*.yml", ".github/workflows/a/b.yml"));
  assert.ok(!match("*.md", "a/b.md"));
  assert.ok(match("vendor/**", "vendor/a/b"));
  assert.ok(match("{,docs/}README.md", "README.md"));
  assert.ok(match("a?(1)+[x].js", "ab(1)+[x].js"));
  assert.ok(!match("a.js", "abjs"));
});

test("what a path has to contain is not taken from between braces", () => {
  const all = ["ab.js", "a/long-name.js", "b/c.js", "long-name.js"];
  const found = (glob) => all.filter(matcher([glob]));
  assert.deepEqual(found("**/{long-name,ab}.js"), ["ab.js", "a/long-name.js", "long-name.js"]);
  assert.deepEqual(found("**/{c,{long-name,x}}.*"), ["a/long-name.js", "b/c.js", "long-name.js"]);
  assert.deepEqual(found("**/long*.js"), ["a/long-name.js", "long-name.js"]);
  assert.deepEqual(found("**"), all);
});

test("both ways to read a glob agree", () => {
  const globs = ["**/a.{yml,yaml}", "a/*", "a/**", "?.b", "**/a/**", "{a,b/}c", "a{b", "*.b", "a**b", "{a,{b,c}/}*"];
  const paths = ["a.yml", "a/b", "a/b/c", "x.b", "/.b", "a", "c/a/d", "b/c", "ab", "a/x/b", "c/a.yaml", ""];
  for (const glob of globs) {
    for (const path of paths) {
      // The empty groups change nothing, but make it too long for a regular expression.
      assert.equal(matcher([`{,}{,}{,}${glob}`])(path), matcher([glob])(path), `${glob} ${path}`);
    }
  }
});

test("a finding can have its own severity, but the config decides", () => {
  const found = [{ file: "a", message: "1", fix: "", severity: "error" }, { file: "a", message: "2", fix: "" }];
  const check = { id: "a-b", severity: "note", files: ["**"], run: () => found };
  const levels = (options) =>
    runChecks([check], contextOf({ a: "" }), options).findings.map(({ severity }) => severity);
  assert.deepEqual(levels({}), ["error", "note"]);
  assert.deepEqual(levels({ severity: { "a-b": "warning" } }), ["warning", "warning"]);
});

test("a glob cannot take forever", { timeout: 20_000 }, () => {
  const long = "a".repeat(200);
  assert.ok(!matcher([`${"*a".repeat(20)}b`])(long));
  assert.ok(matcher(["*a".repeat(20)])(long));
  assert.ok(!matcher(["{a,a}".repeat(40)])(long));
  assert.ok(!matcher(["a".repeat(900_000)])(long));
});

test("YAML values keep their lines", () => {
  const yaml = parseYaml(
    'a:\n  - run: |\n      one\n      ${{ two }}\n  - &x\n    run: "${{ three }}"\n  - *x\n',
  );
  assert.equal(yaml.line(["a"]), 1);
  assert.equal(yaml.line(["a", 0, "run"]), 2);
  assert.equal(yaml.line(["a", 1, "missing"]), 6);
  assert.equal(yaml.line(["nothing"]), 1);
  const at = (path) => yaml.matches(path, /\$\{\{.*?\}\}/g).map(({ line, match }) => [line, match[0]]);
  assert.deepEqual(at(["a", 0, "run"]), [[4, "${{ two }}"]]);
  assert.deepEqual(at(["a", 2, "run"]), [[6, "${{ three }}"]]);
  assert.deepEqual(at(["a"]), []);
  assert.deepEqual(at(["b"]), []);
});

test("broken YAML gives a line and no data", () => {
  const yaml = parseYaml("a: 1\nb: [\n");
  assert.equal(yaml.data, null);
  assert.ok(yaml.errors[0].line >= 2);
  assert.equal(parseYaml("").line(["a"]), 1);
});

test("YAML that grows without limit is an error", () => {
  const levels = Array.from({ length: 12 }, (_, i) => `l${i + 1}: &l${i + 1} [${Array(9).fill(`*l${i}`)}]`);
  const yaml = parseYaml(["l0: &l0 x", ...levels].join("\n"));
  assert.equal(yaml.data, null);
  assert.equal(yaml.errors.length, 1);
});

test("a YAML alias inside of its own value is an error", () => {
  const yaml = parseYaml("a: &a\n  b: &b\n    c: 1\n  d: *b\n  e: *a\n");
  assert.equal(yaml.data, null);
  assert.deepEqual(yaml.errors, [{ message: "An alias is inside of the value that it repeats", line: 5 }]);
  assert.deepEqual(parseYaml("a: &a [1]\nb: [*a, *a]\n").data, { a: [1], b: [[1], [1]] });
});

test("JSON keeps its lines, also with tabs", () => {
  const json = parseJson('{\n\t"name": "x",\n\t"bin": {\n\t\t"y": "z"\n\t}\n}\n');
  assert.deepEqual(json.data, { name: "x", bin: { y: "z" } });
  assert.equal(json.line(["bin", "y"]), 4);
  assert.equal(parseJson('{ "a": secret }').data, null);
  assert.doesNotMatch(parseJson('{ "a": secret }').errors[0].message, /secret/);
});

test("the context knows files, folders, links and submodules", () => {
  const context = contextOf({ "src/a.js": "x", "node_modules/b.js": "x", "c.bin": null }, [
    { path: "link", kind: "symlink" },
    { path: "lib/module", kind: "submodule" },
  ]);
  for (const path of ["src", "src/a.js", "lib", "link", "link/any", "lib/module/any"]) {
    assert.ok(context.has(path), path);
  }
  for (const path of ["sr", "src/b.js", "SRC/a.js", "lib/other"]) assert.ok(!context.has(path), path);
  assert.deepEqual(
    context.only(["**"]).files.map(({ path }) => path),
    ["src/a.js", "c.bin"],
  );
  assert.equal(context.file("link"), undefined);
  assert.equal(context.file("c.bin").readable, false);
  assert.equal(context.file("c.bin").text, "");
});

test("the context tells what git knows about each path", () => {
  const context = contextOf(
    { "run.sh": "x", "a.txt": "x" },
    [
      { path: "run.sh", executable: true, lineEnds: "crlf", ignored: true },
      { path: "link", kind: "symlink", target: "a.txt" },
      { path: "node_modules/link", kind: "symlink", target: "a.txt" },
      { path: "module", kind: "submodule" },
    ],
    (path) => path === "dist",
  ).only(["*.sh"]);
  assert.deepEqual(
    context.files.map(({ path, executable, lineEnds }) => [path, executable, lineEnds]),
    [["run.sh", true, "crlf"]],
  );
  assert.equal(context.file("a.txt").executable, false);
  assert.equal(context.file("a.txt").lineEnds, null);
  assert.deepEqual(context.links, [{ path: "link", target: "a.txt" }]);
  assert.deepEqual(context.submodules, ["module"]);
  assert.deepEqual(context.ignored, ["run.sh"]);
  assert.ok(context.ignores("dist") && !context.ignores("src"));
});

test("steps and triggers, however they are written", () => {
  const file = (text) => contextOf({ "a.yml": text }).file("a.yml");
  assert.deepEqual(triggers(file("on: push")), ["push"]);
  assert.deepEqual(triggers(file("on: [push, issues]")), ["push", "issues"]);
  assert.deepEqual(triggers(file("on:\n  push:\n")), ["push"]);
  assert.deepEqual(triggers(file("")), []);
  assert.deepEqual(
    steps(file("runs:\n  steps:\n    - run: a\n")).map(({ path }) => path),
    [["runs", "steps", 0]],
  );
  assert.deepEqual(steps(file("jobs:\n  a:\n    steps: [null, text]\n  b: null\n")), []);
});

test("npm ranges", () => {
  const inside = [
    ["1.2.3", "1.2.3"],
    ["1.2.3", "^1.0.0"],
    ["0.2.5", "^0.2.3"],
    ["0.0.3", "^0.0.3"],
    ["1.2.3", "~1.2"],
    ["1.9.0", "~1"],
    ["1.2.3", "1.x"],
    ["1.2.3", "1.2"],
    ["1.2.3", "*"],
    ["1.2.3", ""],
    ["1.2.3", ">=1.0.0 <2.0.0"],
    ["1.2.3", ">= 1.0.0"],
    ["3.0.0", "^1.0.0 || ^3.0.0"],
    ["1.0.0-beta.1", "1.0.0-beta.1"],
  ];
  const outside = [
    ["1.2.3", "1.2.4"],
    ["1.2.3", "^1.3.0"],
    ["2.0.0", "^1.0.0"],
    ["0.3.0", "^0.2.3"],
    ["0.0.4", "^0.0.3"],
    ["1.3.0", "~1.2.0"],
    ["2.0.0", ">=1.0.0 <2.0.0"],
    ["2.0.0", "^1.0.0 || ^3.0.0"],
  ];
  const unknown = [
    ["1.2.3", "latest"],
    ["1.2.3", "npm:other@^1.0.0"],
    ["1.2.3", "1.0.0 - 2.0.0"],
    ["1.2.3", "^2.0.0 || beta"],
    ["2.0.0-beta.1", "^1.0.0"],
    ["1.2.3", "github:a/b"],
  ];
  for (const [version, range] of inside) assert.equal(satisfies(version, range), true, range);
  for (const [version, range] of outside) assert.equal(satisfies(version, range), false, range);
  for (const [version, range] of unknown) assert.equal(satisfies(version, range), null, range);
});

test("links leave out code and comments", () => {
  const text = [
    '[a](a.md "Title") ![b](<b c.png>) `[no](no1.md)`',
    "```md",
    "[no](no2.md)",
    "```",
    "<!-- [no](no3.md)",
    "[no](no4.md) -->",
    "[c]: c.md",
    "[^1]: note",
    "[Note]: this is not a link",
    '<a href="d.md"><img alt="" src="e(1).png"></a>',
    "[f](f_(1).md) [no](two words) \\[no\\](no6.md) [C]",
    "1. ~~~",
    "   [no](no5.md)",
    "   ~~~",
  ].join("\n");
  assert.deepEqual(
    links(text)
      .map(({ target, line }) => [target, line])
      .sort((a, b) => a[1] - b[1]),
    [
      ["a.md", 1],
      ["b c.png", 1],
      ["c.md", 7],
      ["d.md", 10],
      ["e(1).png", 10],
      ["f_(1).md", 11],
    ],
  );
});

test("a file with many links takes seconds, not minutes", () => {
  const start = Date.now();
  const all = links("[a](b.md)\n".repeat(100_000));
  assert.equal(all.at(-1).line, 100_000);
  assert.ok(Date.now() - start < 10_000);
});

test("ignore comments", () => {
  const lines = [
    "a # repo-checkup-ignore: one-check",
    "b",
    "  # repo-checkup-ignore: one-check, two-check because it is fine",
    "c",
  ];
  assert.equal(ignoredBy(lines, 1, "one-check"), 1);
  assert.equal(ignoredBy(lines, 2, "one-check"), undefined, "a comment after code is only for its line");
  assert.equal(ignoredBy(lines, 4, "one-check"), 3);
  assert.equal(ignoredBy(lines, 4, "two-check"), 3);
  assert.equal(ignoredBy(lines, 4, "other-check"), undefined);
  assert.equal(ignoredBy(lines, undefined, "one-check"), undefined);

  const found = (text) => ignoreComments({ text, lines: text.split("\n") });
  assert.deepEqual(found(lines.join("\n")), [
    { id: "one-check", line: 1 },
    { id: "one-check", line: 3 },
    { id: "two-check", line: 3 },
  ]);
  assert.deepEqual(found('text = "# repo-checkup-ignore: one-check";'), [], "a text in code");
});

test("the config is strict", () => {
  const parse = (text) => parseConfig(text, ["one-check"]);
  assert.deepEqual(parse(null), { off: [], ignore: [], severity: {} });
  assert.deepEqual(parse("# nothing\n"), { off: [], ignore: [], severity: {} });
  assert.deepEqual(parse("off: [one-check]\nignore:\n  - a/**\n"), {
    off: ["one-check"],
    ignore: ["a/**"],
    severity: {},
  });
  assert.deepEqual(parse("severity:\n  one-check: note\n").severity, { "one-check": "note" });
  assert.throws(() => parse("off: [other]"), /no check called "other"/);
  assert.throws(() => parse("of: []"), /unknown option "of"/);
  assert.throws(() => parse("off: one-check"), /must be a list/);
  assert.throws(() => parse("- a"), /expected/);
  assert.throws(() => parse("severity: [one-check]"), /on each line/);
  assert.throws(() => parse("severity: { one-check: high }"), /note, warning, error/);
  assert.throws(() => parse("severity: { other: note }"), /no check called "other"/);
  assert.throws(() => parse("off: ["), /line/);
});

test("steps shared with an alias are reported once", () => {
  const text = [
    "on: push",
    "jobs:",
    "  a:",
    "    steps: &steps",
    "      - run: date",
    "  b:",
    "    steps: *steps",
  ];
  const check = {
    id: "a",
    severity: "note",
    files: ["**"],
    run: ({ files: [file] }) =>
      steps(file).map(({ path }) => ({
        file: file.path,
        line: file.yaml.line(path),
        message: "m",
        fix: "f",
      })),
  };
  const { findings } = runChecks([check], contextOf({ "a.yml": text.join("\n") }));
  assert.deepEqual(
    findings.map(({ line }) => line),
    [5],
  );
});

test("findings are sorted, and a broken check does not hide the others", () => {
  const check = (id, run) => ({ id, severity: "warning", files: ["**"], run });
  const finding = (file, line) => ({ file, line, message: "m", fix: "f" });
  const { findings, failures } = runChecks(
    [
      check("b", () => [finding("b", 2), finding("a"), finding("b", 1), finding("skip/x", 1)]),
      check("a", () => {
        throw new Error("oops");
      }),
    ],
    contextOf({ a: "", b: "" }),
    { ignore: ["skip/**"] },
  );
  assert.deepEqual(
    findings.map(({ file, line }) => [file, line]),
    [
      ["a", null],
      ["b", 1],
      ["b", 2],
    ],
  );
  assert.deepEqual(
    failures.map(({ check }) => check),
    ["a"],
  );
  assert.ok(reaches(findings, "note") && reaches(findings, "warning"));
  assert.ok(!reaches(findings, "error") && !reaches(findings, "never"));
});
