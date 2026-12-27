import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/page-broken-anchor.js";
import { findings, lines } from "../context.js";

test("sections that are not there", () => {
  const text = "[a](#set-up)\n[b](#setup)\n[c](other.md#one)\n[d](other.md#two)\n\n## Set up\n";
  const files = { "docs/a.md": text, "docs/other.md": "# One\n" };
  assert.deepEqual(lines(check, files), [2, 4]);
  const [own, other] = findings(check, files);
  assert.match(own.message, /this page has no section/);
  assert.equal(own.fix, 'Write it as "#set-up".');
  assert.match(other.message, /docs\/other\.md has no section/);
});

test("lines of a page, which GitHub only shows if the link asks for them", () => {
  const found = (target) => findings(check, { "docs/a.md": `[a](${target})`, "docs/b.md": "" });
  assert.match(found("b.md#L10-L20")[0].fix, /^Write it as "b\.md\?plain=1#L10-L20"/);
  assert.match(found("b.md#L1")[0].fix, /^Write it as "b\.md\?plain=1#L1"/);
  assert.deepEqual(found("b.md?plain=1#L1"), []);
});

test("any page that people read on GitHub, but not the main README", () => {
  for (const path of ["CONTRIBUTING.md", "docs/a.md", "packages/a/README.md"])
    assert.equal(findings(check, { [path]: "[a](#no)" }).length, 1, path);
  for (const path of ["README.md", "CHANGELOG.md", "website/a.md", "vendor/a/README.md", "test/a.md"])
    assert.deepEqual(findings(check, { [path]: "[a](#no)" }), [], path);
});

test("names that a website creates", () => {
  assert.deepEqual(findings(check, { "docs/a.md": "---\ntitle: A\n---\n\n[a](#no)" }), []);
  assert.deepEqual(findings(check, { "docs/a.md": "[a](b.md#no)", "docs/b.md": "---\ntitle: B\n---\n" }), []);
  for (const title of ["## Title {#name}", "## Title {: #name }"])
    assert.deepEqual(findings(check, { "docs/a.md": `[a](#name)\n\n${title}\n` }), [], title);
});

test("pages of a website that a program makes, and links to them", () => {
  const broken = "[a](#no)";
  const files = { "SETUP.md": `[a](docs/a.md#no)\n${broken}`, "docs/a.md": broken, "lib/a.md": broken };
  const settings = { "mkdocs.yml": "site_name: A", "docs/.vitepress/config.js": "", "docs/conf.py": "extensions = []" };
  for (const [path, text] of Object.entries(settings)) {
    const found = findings(check, { ...files, [path]: text });
    assert.deepEqual(
      found.map(({ file, line }) => `${file}:${line}`),
      ["SETUP.md:2", "lib/a.md:1"],
      path,
    );
  }
  assert.equal(findings(check, { ...files, "docs/conf.py": "port = 1" }).length, 4, "of another program");
  assert.equal(findings(check, { ...files, "mkdocs.yml": 'docs_dir: "lib"' }).length, 3);
});
