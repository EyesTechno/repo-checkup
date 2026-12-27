import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/readme-broken-link.js";
import { findings, lines } from "../context.js";

const others = { "docs/guide.md": "", "docs/my file.md": "", LICENSE: "", ".github/a.yml": "" };

test("files that are not there", () => {
  assert.deepEqual(
    lines(check, { ...others, "README.md": "# A\n\n[a](docs/no.md)\n![b](/no.png) [c]\n\n[c]: no\n" }),
    [3, 4, 6],
  );
  assert.deepEqual(lines(check, { ...others, "docs/README.md": "[a](docs/guide.md)" }), [1]);
});

test("says when only the capital letters differ", () => {
  const [{ fix }] = findings(check, { ...others, "README.md": "[a](license)" });
  assert.match(fix, /"LICENSE"/);
});

test("says what to write if the file has another ending", () => {
  const fix = (target, files) => findings(check, { ...files, "README.md": `[a](${target})` })[0].fix;
  assert.match(fix("LICENSE", { "LICENSE.md": "" }), /^Write it as "LICENSE\.md"/);
  assert.match(fix("docs/a.txt", { "docs/a.md": "" }), /^Write it as "docs\/a\.md"/);
  assert.match(fix("LICENSE", { "LICENSE.md": "", "LICENSE.txt": "" }), /^Correct the path/, "it can be any of them");
  assert.match(fix("guide.md", { "guide.js": "" }), /^Correct the path/, "that is not the same text");
});

test("says what to write for a website", () => {
  const fix = (target) => findings(check, { "README.md": `[a](${target})` })[0].fix;
  assert.match(fix("docs.example.com/start"), /write it as "https:\/\/docs\.example\.com\/start"/);
  assert.match(fix("www.example.fr"), /write it as "https:\/\/www\.example\.fr"/);
  assert.match(fix("<(https://example.com/a)>"), /^Write it as "https:\/\/example\.com\/a", without/);
  assert.match(fix("example.md"), /^Correct the path/);
});

test("links that work", () => {
  const targets = [
    "docs/guide.md#part",
    "docs/",
    "docs",
    "./LICENSE",
    "/LICENSE?raw=true",
    "docs/my%20file.md",
    "<docs/my file.md>",
    "#top",
    "https://example.com/no.md",
    "//example.com",
    "mailto:a@example.com",
    "../../issues",
    "../../actions/workflows/test.yml/badge.svg",
    ".",
    "{{ url }}/a.md",
    "%E0%A4%A/../LICENSE",
  ];
  const text = targets.map((target) => `[a](${target})`).join("\n");
  assert.deepEqual(findings(check, { ...others, "README.md": text }), []);
  assert.deepEqual(findings(check, { ...others, "docs/README.md": "[a](guide.md) [b](../LICENSE)" }), []);
});

test("a definition only counts if something uses it", () => {
  const readme = (text) => lines(check, { "README.md": `${text}\n\n[Product  Image]: images/no.png` });
  // As in https://github.com/othneildrew/Best-README-Template, which many projects start from.
  assert.deepEqual(readme("[![logo][other]](https://example.com)"), []);
  for (const use of ["[product image]", "![a][Product Image]", "[![logo][product\nimage]](https://example.com)"])
    assert.equal(readme(use).length, 1, use);
  assert.deepEqual(lines(check, { "README.md": "[`a`]\n\n[`a`]: no.md" }), [3]);
});

test("things that are not known", () => {
  const linked = [
    { path: "lib", kind: "submodule" },
    { path: "docs2", kind: "symlink" },
  ];
  assert.deepEqual(findings(check, { "README.md": "[a](lib/a.md) [b](docs2/a.md)" }, linked), []);
  assert.deepEqual(findings(check, { "packages/a/README.md": "[a](no.md)" }), [], "only the main READMEs");
});

test("links of a website in docs", () => {
  const settings = "---\nhome: true\n---\n";
  assert.deepEqual(lines(check, { "docs/README.md": `${settings}[a](/guide/)\n[b](no.md)` }), [5]);
  assert.deepEqual(lines(check, { "docs/README.md": "[a](/guide/)" }), [1]);
  assert.deepEqual(lines(check, { "README.md": `${settings}[a](/guide/)` }), [4]);
});

test("one finding for each folder that is not there", () => {
  const text = "[a](api/a.md)\n[b](api/v2/b.md)\n[c](docs/no.md)\n[d](docs/none.md)\n[e](img/e.png)\n[f](api/c.md)\n";
  const found = findings(check, { ...others, "README.md": text });
  assert.deepEqual(
    found.map(({ line }) => line),
    [1, 3, 4, 5],
  );
  assert.match(found[0].message, /"api\/a\.md" .* The folder "api" is not there, and 2 more links lead to it\.$/);
  assert.match(found[1].message, /not in the repository\.$/);
  const two = findings(check, { "README.md": "[a](api/a.md) [b](api/b.md)" });
  assert.match(two[0].message, /1 more link leads to it\.$/);
});

test("several links to the same file, or to a folder and what it had, are one finding", () => {
  const [file, folder, ...others] = findings(check, { "README.md": "[a](a.md) [a](a.md#b)\n[b](b) [c](b/c.md)" });
  assert.deepEqual(others, []);
  assert.match(file.message, /not in the repository\. 1 more link leads to it\.$/);
  assert.match(folder.message, /The folder "b" is not there, and 1 more link leads to it\.$/);
});

test("does not say to add a file that .gitignore excludes", () => {
  const ignores = (path) => path === ".env";
  const [ignored, other] = findings(check, { "README.md": "[a](./.env) [b](no.md)" }, [], ignores);
  assert.match(ignored.fix, /without a link/);
  assert.match(other.fix, /add the file to git/);
});
