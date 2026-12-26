import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { SEVERITIES } from "../src/run.js";

const folder = (path) => new URL(`../${path}/`, import.meta.url);
const names = (path, ending) =>
  readdirSync(folder(path))
    .filter((name) => name.endsWith(ending))
    .map((name) => name.slice(0, -ending.length));

const ids = names("checks", ".js");
const SECTIONS = ["## What it finds", "## Why it matters", "## How to fix it", "## When to turn it off"];

// A check only looks at its context: no files, no network, no programs.
const ALLOWED = /^(\.\.\/src\/(workflow|markdown|[\w-]+-helpers)\.js|node:(path|url|zlib))$/;

for (const id of ids) {
  test(`${id} is complete`, async () => {
    const { default: check } = await import(new URL(`${id}.js`, folder("checks")));
    const keys = Object.keys(check).filter((key) => key !== "last");
    assert.deepEqual(keys.sort(), ["files", "id", "run", "severity", "title"]);
    assert.equal(check.id, id, "the id is the name of the file");
    assert.match(id, /^[a-z0-9]+(-[a-z0-9]+)+$/);
    assert.match(check.title, /^[A-Z].*[^.]$/);
    assert.ok(SEVERITIES.includes(check.severity));
    assert.ok(check.files.length && check.files.every((glob) => typeof glob === "string"));
    assert.equal(typeof check.run, "function");
  });

  test(`${id} only looks at its context`, () => {
    const source = readFileSync(new URL(`${id}.js`, folder("checks")), "utf8");
    const imports = [...source.matchAll(/\bfrom\s+["']([^"']+)["']/g)].map((match) => match[1]);
    for (const name of imports) assert.match(name, ALLOWED);
    assert.doesNotMatch(source, /\bimport\s*\(|\bimport\s*["']|\bfetch\s*\(|\bprocess\b|\beval\s*\(/);
  });

  test(`${id} has tests and docs`, () => {
    assert.ok(existsSync(new URL(`${id}.test.js`, folder("test/checks"))), `add test/checks/${id}.test.js`);
    assert.ok(existsSync(new URL(`${id}.md`, folder("docs/checks"))), `add docs/checks/${id}.md`);
    const docs = readFileSync(new URL(`${id}.md`, folder("docs/checks")), "utf8");
    assert.ok(docs.startsWith(`# ${id}\n`));
    for (const section of SECTIONS) assert.ok(docs.includes(`\n${section}\n`), `add "${section}"`);
  });
}

test("there are no tests or docs without a check", () => {
  assert.deepEqual(names("test/checks", ".test.js"), ids);
  assert.deepEqual(names("docs/checks", ".md"), ids);
});
