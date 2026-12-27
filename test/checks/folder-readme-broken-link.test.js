import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/folder-readme-broken-link.js";
import { findings, lines } from "../context.js";

test("links of the README of a folder", () => {
  const files = {
    "packages/a/README.md": "# A\n\n[a](b.md) [b](../b/c.md)\n![c](/img/no.png)\n",
    "packages/b/c.md": "",
    "img/a.png": "",
  };
  assert.deepEqual(lines(check, files), [3, 4]);
  assert.deepEqual(lines(check, { "lib/Readme.md": "[a](../LICENSE)" }), [1]);
});

test("the fix says what to write", () => {
  const fix = (target) => findings(check, { "lib/README.md": `[a](${target})`, "docs/a.md": "" })[0].fix;
  assert.match(fix("docs/a.md"), /as "\.\.\/docs\/a\.md"/);
  assert.match(fix("[url](https://example.com)"), /link inside another one/);
});

test("the fix takes the closest folder that has the path", () => {
  const all = { "examples/a.js": "", "ui/examples/a.js": "" };
  const fix = (target) => findings(check, { ...all, "ui/src/README.md": `[a](${target})` })[0].fix;
  assert.match(fix("examples/a.js"), /^Write it as "\.\.\/examples\/a\.js"/);
  assert.match(fix("ui/examples/a.js"), /^Write it as "\.\.\/examples\/a\.js"/);
  assert.match(fix("./examples/a.js"), /^Write it as "\.\.\/examples\/a\.js"/);
  assert.match(fix("./src/a.js"), /^Correct the path/);
});

test("the main READMEs have their own check", () => {
  for (const path of ["README.md", "docs/README.md", ".github/README.md"])
    assert.deepEqual(findings(check, { [path]: "[a](no.md)" }), [], path);
});

test("folders whose links start in another place", () => {
  for (const folder of ["vendor/a", "third_party/a", "deps/a", "site/content/a", "docs/a", "cli/templates/a", "test/a"])
    assert.deepEqual(findings(check, { [`${folder}/README.md`]: "[a](no.md)" }), [], folder);
});

test("links that can be something else", () => {
  const targets = ["/guide/start", "a::B", "macro@a", "dist/a.js", "../build", ".cache", "https://example.com", "#a"];
  for (const target of targets)
    assert.deepEqual(findings(check, { "lib/README.md": `[a](${target})` }), [], target);
});
