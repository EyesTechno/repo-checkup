import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/readme-broken-own-link.js";
import { findings, lines } from "../context.js";

const manifest = (repository) => ({ "package.json": JSON.stringify({ repository }) });
const BAD = "[a](https://github.com/me/app/blob/main/no.md)";

test("pages that are not there", () => {
  const urls = [
    "https://github.com/me/app/blob/main/no.md",
    "https://github.com/Me/App/tree/master/docs/no",
    "https://github.com/me/app/raw/HEAD/no.png",
    "https://raw.githubusercontent.com/me/app/main/no.png?raw=true",
    "https://raw.githubusercontent.com/me/app/refs/heads/main/no.png",
  ];
  const files = {
    ...manifest("me/app"),
    "docs/a.md": "",
    "README.md": urls.map((url) => `![a](${url})`).join("\n"),
  };
  assert.deepEqual(lines(check, files), [1, 2, 3, 4, 5]);
});

test("knows the repository from the manifests", () => {
  const urls = [
    "me/app",
    "github:me/app",
    { type: "git", url: "git+https://github.com/me/app.git" },
    "git@github.com:me/app.git",
    "https://github.com/me/app/",
  ];
  for (const url of urls) assert.equal(findings(check, { ...manifest(url), "README.md": BAD }).length, 1);
  const others = {
    "Cargo.toml": '[package]\nrepository = "https://github.com/me/app"\n',
    "pyproject.toml": '[project.urls]\nSource = "https://github.com/me/app"\n',
    "go.mod": "module github.com/me/app/v2\n",
  };
  for (const [path, text] of Object.entries(others)) {
    assert.equal(findings(check, { [path]: text, "README.md": BAD }).length, 1, path);
  }
  assert.deepEqual(findings(check, { "README.md": BAD }), []);
  assert.deepEqual(findings(check, { ...manifest("https://gitlab.com/me/app"), "README.md": BAD }), []);
});

test("links that work, or that cannot be known", () => {
  const urls = [
    "https://github.com/me/app/blob/main/docs/my%20file.md#part",
    "https://github.com/me/app/tree/main/docs/",
    "https://github.com/me/app/tree/main",
    "https://github.com/me/app/blob/v1.x/no.md",
    "https://github.com/me/app/blob/0123456789abcdef0123456789abcdef01234567/no.md",
    "https://github.com/me/other/blob/main/no.md",
    "https://github.com/me/app/issues",
    "https://github.com/me/app/blob/main/${name}.md",
  ];
  const files = {
    ...manifest("me/app"),
    "docs/my file.md": "",
    "README.md": urls.map((url) => `[a](${url})`).join("\n"),
  };
  assert.deepEqual(findings(check, files), []);
});
