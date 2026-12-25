import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/readme-broken-badge.js";
import { findings, lines } from "../context.js";

const base = {
  "package.json": '{ "repository": "me/app" }',
  ".github/workflows/test.yml": "name: Unit tests\non: push\n",
  ".github/workflows/lint.yaml": "on: push\n",
};
const readme = (urls) => ({ "README.md": urls.map((url) => `![a](${url})`).join("\n") });

test("workflows that are not there", () => {
  const urls = [
    "https://github.com/me/app/actions/workflows/ci.yml/badge.svg?branch=main",
    "https://github.com/Me/App/actions/workflows/ci.yml",
    "../../actions/workflows/ci.yml/badge.svg",
    "https://github.com/me/app/workflows/CI/badge.svg",
    "https://img.shields.io/github/actions/workflow/status/me/app/ci.yml?label=ci",
    "https://img.shields.io/github/workflow/status/other/thing/CI",
  ];
  assert.deepEqual(lines(check, { ...base, ...readme(urls) }), [1, 2, 3, 4, 5, 6]);
});

test("a badge inside a link is one finding", () => {
  const url = "https://github.com/me/app/actions/workflows/ci.yml";
  assert.equal(findings(check, { ...base, "README.md": `[![CI](${url}/badge.svg)](${url})` }).length, 1);
});

test("workflows that exist, or that cannot be known", () => {
  const urls = [
    "https://github.com/me/app/actions/workflows/test.yml/badge.svg",
    "../../actions/workflows/lint.yaml/badge.svg",
    "https://github.com/me/app/workflows/Unit%20tests/badge.svg",
    "https://github.com/me/app/workflows/.github/workflows/lint.yaml/badge.svg",
    "https://github.com/me/app/actions",
    "https://github.com/me/app/actions/workflows/github-code-scanning/codeql/badge.svg",
    "https://github.com/me/other/actions/workflows/ci.yml/badge.svg",
    "https://img.shields.io/github/actions/workflow/status/me/other/ci.yml",
    "https://img.shields.io/npm/v/app",
  ];
  assert.deepEqual(findings(check, { ...base, ...readme(urls) }), []);
  const [bad] = ["https://github.com/me/app/actions/workflows/ci.yml/badge.svg"];
  assert.deepEqual(findings(check, readme([bad])), [], "the repository is not known");
});
