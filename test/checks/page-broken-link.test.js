import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/page-broken-link.js";
import { findings, lines } from "../context.js";

const others = { "docs/guide.md": "", "docs/img/a.png": "", "src/a.js": "" };

test("links to files that are not there", () => {
  const text = "# A\n\n[a](guide.md) [b](keys.md#part)\n![c](img/no.png)\n[d](../src/b.js)\n";
  assert.deepEqual(lines(check, { ...others, "docs/connect.md": text }), [3, 4, 5]);
  assert.deepEqual(lines(check, { ...others, "DEVELOPERS.md": "[a](guide.md)" }), [1]);
});

test("the path starts in the folder of the page", () => {
  const [{ fix }] = findings(check, { ...others, "docs/connect.md": "[a](docs/guide.md)" });
  assert.match(fix, /^Write it as "guide\.md"/);
});

test("links of a folder that are written for the one above are one finding", () => {
  const files = { "src/a.c": "", "src/b.c": "", "docs/debt/new/ok.md": "[a](../../../src/a.c)" };
  for (const name of ["a", "b"]) files[`docs/debt/new/${name}.md`] = `[a](../../src/${name}.c)`;
  const all = findings(check, files);
  assert.equal(all.length, 1);
  assert.match(all[0].message, /The same happens in docs\/debt\/new\/b\.md:1\.$/);
  assert.match(all[0].fix, /^Write it as "\.\.\/\.\.\/\.\.\/src\/a\.c"/);

  const other = findings(check, { ...files, "docs/debt/new/c.md": "[a](../../src/gone.c)" });
  assert.equal(other.length, 2, "a file that is not there at all");
  assert.deepEqual(findings(check, { "docs/a.md": "[a](/src/a.c)", "src/a.c": "" }), []);
});

test("the same link in several pages, such as translations, is one finding", () => {
  const text = "[a](demo.test)\n[b](keys.md)";
  const all = findings(check, { "GUIDE.ja.md": text, "GUIDE.zh.md": `\n${text}` });
  assert.equal(all.length, 2);
  assert.match(all[0].message, /"demo\.test" .* The same happens in GUIDE\.zh\.md:2\.$/);
  assert.match(all[1].message, /"keys\.md" .* The same happens in GUIDE\.zh\.md:3\.$/);
});

test("the pictures of a folder that was copied without them are one finding", () => {
  const files = { "docs/sort/a.md": "![a](a.assets/1.png)\n![b](b.svg)", "docs/sort/b.md": "![a](b.assets/2.png)" };
  const all = findings(check, files);
  assert.equal(all.length, 1);
  assert.match(all[0].message, /The same happens in line 2 and docs\/sort\/b\.md:1\.$/);
  assert.equal(findings(check, { ...files, "docs/tree/a.md": "![a](a.assets/3.png)" }).length, 2, "another folder");
  assert.equal(findings(check, { ...files, "img/b.svg": "" }).length, 2, "one has a place to correct it to");
});

test("the fix says where a file with that name is now, if there is only one", () => {
  const all = { "docs/time/series.md": "", "a/two.md": "", "b/two.md": "", "lib/README.md": "" };
  const fix = (target) => findings(check, { ...all, "docs/api/a.md": `[a](${target})` })[0].fix;
  assert.match(fix("series.md#part"), /now in "docs\/time\/series\.md", write it as "\.\.\/time\/series\.md"\.$/);
  assert.match(fix("two.md"), /^Correct the path/);
  assert.equal(findings(check, { ...all, "docs/api/a.md": "[a](x/index.md)" })[0].fix, fix("two.md"));
});

test("links that can be a page of a website, or a file that is not in git on purpose", () => {
  for (const target of ["keys", "keys.html", "../api/", "/docs/keys.md", "@ref", "TODO", "../dist/a.js"])
    assert.deepEqual(findings(check, { "docs/a.md": `[a](${target})` }), [], target);
  const ignores = (path) => path === "config.local.yml";
  assert.deepEqual(findings(check, { "SETUP.md": "[a](config.local.yml)" }, [], ignores), []);
});

test("pages for a website, of others or about the past", () => {
  assert.deepEqual(findings(check, { "docs/a.md": "---\ntitle: A\n---\n\n[a](no.md)" }), []);
  for (const path of [
    "website/docs/a.md",
    "vendor/lib/a.md",
    "test/a.md",
    "templates/a.md",
    "CHANGELOG.md",
    "docs/changelog-v3.md",
    "CHANGELOG/v3.5.md",
    "docs/archive/a.md",
    "docs/plans/login.md",
    "docs/design/queue/login.md",
    "docs/results/2026-05-30-login.md",
    ".github/ISSUE_TEMPLATE/bug.md",
    ".github/PULL_REQUEST_TEMPLATE.md",
  ])
    assert.deepEqual(findings(check, { [path]: "[a](no.md)" }), [], path);
  for (const path of ["docs/newsletter.md", "docs/design.md", "docs/planes/a.md", "docs/v2026-55.md"])
    assert.equal(findings(check, { [path]: "[a](no.md)" }).length, 1, path);
});

test("other checks look at the READMEs and the community files", () => {
  for (const path of ["README.md", "lib/README.md", "CONTRIBUTING.md", ".github/SECURITY.md"])
    assert.deepEqual(findings(check, { [path]: "[a](no.md)" }), [], path);
});

test("pages of a website, whose program says which links are broken", () => {
  const files = { "SETUP.md": "[a](no.md)", "guide/a.md": "[a](no.md)", ".dumirc.ts": "" };
  const paths = findings(check, files).map(({ file }) => file);
  assert.deepEqual(paths, ["SETUP.md"], "the files at the top are read on GitHub");
});

test("a page where no link works is for another folder", () => {
  const found = (text) => findings(check, { ...others, "src/index.md": text }).length;
  assert.equal(found("[a](a.md) [b](b.md) [c](d.md)"), 0);
  assert.equal(found("[a](a.md) [b](b.md)"), 2, "with a few it can be by chance");
  assert.equal(found("[a](a.md) [b](b.md) [c](a.js)"), 2);
  assert.equal(found("[a](docs/guide.md) [b](b.md) [c](c.md)"), 3, "written from the top");
});
