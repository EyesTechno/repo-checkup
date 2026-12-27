import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/readme-broken-anchor.js";
import { findings, lines } from "../context.js";

const link = (targets) => targets.map((target) => `[a](${target})`).join("\n");
const of = (titles, ...targets) => findings(check, { "README.md": `${link(targets)}\n\n${titles}\n` });

test("sections that are not there", () => {
  assert.deepEqual(lines(check, { "README.md": "# Install\n\n[a](#install)\n[b](#instal)\n" }), [4]);
  assert.equal(of("# Install", "#install-1").length, 1, "only repeated titles get a number");
  assert.equal(of("```sh\n# install\n```", "#install").length, 1, "comments in code are not titles");
  assert.equal(of("# 🚀 Start", "#start").length, 1, "the space after the emoji counts");
});

test("sections of other files", () => {
  const files = {
    "docs/a.md": "# One\n",
    "README.md": "[a](docs/a.md#one)\n[b](docs/a.md#two)\n[c](docs/no.md#x)",
  };
  const [finding, ...rest] = findings(check, files);
  assert.equal(finding.line, 2);
  assert.match(finding.message, /docs\/a\.md has no section/);
  assert.deepEqual(rest, [], "a missing file is for readme-broken-link");
});

test("suggests a name that is almost the same", () => {
  assert.match(of("## Set up & run", "#set-up-run")[0].fix, /"#set-up--run"/);
});

// From https://docs.github.com/en/get-started/writing-on-github
test("the names GitHub gives", () => {
  const titles = {
    "# Sample Section": "sample-section",
    "## This'll be a _Helpful_ Section About the Greek Letter Θ!":
      "thisll-be-a-helpful-section-about-the-greek-letter-Θ",
    "# Same\n# Same": "same-1",
    "# `--fail-on <level>`": "--fail-on-level",
    "# [Docs](https://example.com) & more #": "docs--more",
    "# ![logo](a.png) Name": "name",
    "# snake_case_name": "snake_case_name",
    "# 🚀 Start": "-start",
    "# ⚙️ Setup": "%EF%B8%8F-setup",
    "# :tada: New": "tada-new",
    "# Instalación": "instalaci%C3%B3n",
    "# 安装": "安装",
    "Under\n=====": "under",
    "- ## In a list": "in-a-list",
    '<h2 align="center">\n  In <b>HTML</b>\n</h2>': "in-html",
    '<a name="Here"></a>': "here",
    "<div id='there'>": "there",
  };
  for (const [title, name] of Object.entries(titles)) assert.deepEqual(of(title, `#${name}`), [], name);
});

test("a title with a name between < and > that is not a tag", () => {
  assert.deepEqual(of("## -d <distro_name>", "#-d-distro_name"), []);
  assert.deepEqual(of("## Write to <ana@example.com>", "#write-to-anaexamplecom"), []);
  assert.deepEqual(of('## The <b class="a">new</b> one<br/>', "#the-new-one"), []);
  assert.equal(of("## A <b>new</b> one", "#a-bnewb-one").length, 1);
});

test("an old table of contents is one finding, but a name that is known has its own", () => {
  const found = findings(check, { "README.md": "[a](#a)\n[b](#b)\n[c](#c)\n[d](#set-up)\n\n## Setup\n" });
  assert.deepEqual(
    found.map(({ line }) => line),
    [1, 4],
  );
  assert.match(found[0].message, /The same happens in line 2 and line 3\.$/);
  assert.equal(found[1].fix, 'Write it as "#setup".');
});

test("the message has each line once", () => {
  const message = (text) => findings(check, { "README.md": text })[0].message;
  assert.match(message("[a](#a) [b](#b)\n[c](#c) [d](#d)"), /The same happens in line 2\.$/);
  assert.match(message("[a](#a) [b](#b)"), /with that name\.$/);
});

test("places that are not sections", () => {
  assert.deepEqual(
    of("# A", "#", "#top", "#readme", "#user-content-a", "https://example.com/#no", "a.js#L3"),
    [],
  );
  assert.deepEqual(of("Text[^1]\n\n[^1]: Note", "#user-content-fn-1"), []);
});

test("the table of all-contributors", () => {
  const readme = [
    "<!-- ALL-CONTRIBUTORS-LIST:START - Do not remove or modify this section -->",
    '<td><a href="#infra-ana" title="Infrastructure">🚇</a></td>',
    "<!-- ALL-CONTRIBUTORS-LIST:END -->",
    "[no](#no)",
  ];
  assert.deepEqual(lines(check, { "README.md": readme.join("\n") }), [4]);
  assert.deepEqual(lines(check, { "README.md": readme.toSpliced(2, 1).join("\n") }), [2]);
});

test("the badge of all-contributors", () => {
  const readme = [
    "<!-- ALL-CONTRIBUTORS-BADGE:START - Do not remove or modify this section -->",
    "[![All Contributors](badge.svg)](#contributors-)",
    "<!-- ALL-CONTRIBUTORS-BADGE:END -->",
    "[no](#no)",
  ];
  assert.deepEqual(lines(check, { "README.md": readme.join("\n") }), [4]);
});

test("a file made to be slow", { timeout: 20_000 }, () => {
  const size = 200_000;
  for (const part of ["# a" + " ".repeat(size) + "b", "<a ".repeat(size / 3), `# ${"[".repeat(size)}`]) {
    assert.deepEqual(of(part, "#top"), []);
  }
});

// terraform-docs writes its tables like this.
test("a link with \\_ leads to the name with _", () => {
  const table = '<a name="input_log_level"></a> [log\\_level](#input\\_log\\_level)';
  assert.deepEqual(of(table), []);
  assert.equal(of(table, "#input\\_log").length, 1);
  assert.equal(of(`${table}\n<a href="#input\\_log\\_level">a</a>`).length, 1, "HTML has no escapes");
});
