import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/workflow-path-without-files.js";
import { findings } from "../context.js";

const PATH = ".github/workflows/a.yml";
const files = { "docs/a.md": "", "src/lib/b.js": "", "package.json": "" };

const workflow = (patterns, filter = "paths") =>
  ["on:", "  push:", `    ${filter}:`, ...patterns.map((pattern) => `      - "${pattern}"`), "jobs: {}"].join("\n");
const of = (patterns, filter) => findings(check, { ...files, [PATH]: workflow(patterns, filter) });

test("files and folders that are gone", () => {
  const found = of(["src/**", "doc/**", "src/old/*.js", "webpack.config.js", "Docs/a.md"]);
  assert.deepEqual(
    found.map(({ line, severity }) => [line, severity]),
    [
      [5, "note"],
      [6, "note"],
      [7, "note"],
      [8, "note"],
    ],
  );
  assert.match(found[1].message, /^"src\/old\/\*\.js" matches nothing, because there is no "src\/old"/);
});

test("entries that leave out something that is not there do no harm", () => {
  assert.deepEqual(of(["doc/**", "LICENSE"], "paths-ignore"), []);
  assert.deepEqual(of(["src/**", "!src/old/**"]), []);
});

test("a folder without /**", () => {
  const [{ severity, fix }, ...others] = of(["package.json", "src/lib"]);
  assert.deepEqual(others, []);
  assert.equal(severity, "warning");
  assert.equal(fix, 'Write it as "src/lib/**".');
  assert.equal(of(["src/lib"], "paths-ignore").length, 1);
});

test("a workflow that can never start", () => {
  const [{ severity, message, line }, ...others] = of(["lib/**", "!docs/**", "app/*.js"]);
  assert.deepEqual(others, []);
  assert.deepEqual([severity, line], ["error", 4]);
  assert.match(message, /"push" never starts this workflow/);
  assert.equal(of(["src"])[0].severity, "error");
  // The question mark means something else here, so it is not known.
  assert.equal(of(["lib/**", "sr?c/**"])[0].severity, "note");
  // A tag starts it, whatever the paths are.
  const text = workflow(["lib/**"]).replace("    paths:", "    tags: [v*]\n    paths:");
  assert.equal(findings(check, { ...files, [PATH]: text })[0].severity, "note");
});

test("the same pattern in several places is one finding", () => {
  const found = findings(check, {
    ...files,
    [PATH]: workflow(["src/**", "doc/**"]).replace("jobs:", `  pull_request:\n    paths: [src/**, doc/**]\njobs:`),
    ".github/workflows/b.yml": workflow(["src/**", "doc/**"]),
  });
  assert.equal(found.length, 1);
  assert.match(found[0].message, /The same happens in line 7 and \.github\/workflows\/b\.yml:5\.$/);
});

test("patterns that match, or can match a new file", () => {
  assert.deepEqual(of(["src/**", "docs/*.txt", "**/yarn.lock", "*.toml", PATH, "src/lib/b.js"]), []);
  assert.deepEqual(of(["src/**", "./doc/**", "/doc"]), [], "another check explains these");
  const linked = [{ path: "vendor", kind: "submodule" }];
  const text = workflow(["vendor", "vendor/a", "docs/**"]);
  assert.deepEqual(findings(check, { ...files, [PATH]: text }, linked), []);
});

test("workflows without a list of paths", () => {
  const events = ["push", "[push]", "{ push: }", "{ push: { paths: doc } }", "{ push: { paths: [1] } }"];
  for (const text of ["", ...events.map((event) => `on: ${event}`)])
    assert.deepEqual(findings(check, { [PATH]: text }), [], text);
});
