import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/dependabot-invalid.js";
import { findings, lines } from "../context.js";

const PATH = ".github/dependabot.yml";
const entry = (ecosystem, place, schedule = "schedule: { interval: weekly }") =>
  ["version: 2", "updates:", `  - package-ecosystem: ${ecosystem}`, `    ${place}`, `    ${schedule}`].join(
    "\n",
  );
const at = (text, others = {}) => lines(check, { [PATH]: text, ...others });

test("entries that lack something", () => {
  assert.deepEqual(at(entry('""', "directory: /")), [3]);
  assert.deepEqual(at(entry("npm", "labels: []")), [3]);
  assert.deepEqual(at(entry("github-actions", "directory: /", "labels: []")), [3]);
  assert.deepEqual(at("updates: []\n"), [1]);
  assert.deepEqual(at("version: 1\nupdates: []\n"), [1]);
  assert.deepEqual(at("version: 2\nupdates: [\n").length, 1);
});

test("folders with no project", () => {
  assert.deepEqual(at(entry("npm", "directory: /docs"), { "docs/index.md": "" }), [4]);
  assert.deepEqual(at(entry("docker", "directory: /images")), [4]);
  assert.deepEqual(at(entry("gomod", "directory: /")), [4]);
  const [finding] = findings(check, { [PATH]: entry("npm", "directory: /docs"), "docs/index.md": "" });
  assert.match(finding.message, /no package\.json in "docs"/);
});

test("each folder of a list has its line", () => {
  const text = [
    "version: 2",
    "updates:",
    "  - package-ecosystem: npm",
    "    directories:",
    "      - /",
    "      - /web",
    "      - /packages/*",
    "    schedule: { interval: daily }",
  ];
  assert.deepEqual(at(text.join("\n"), { "package.json": "{}" }), [6]);
});

test("configurations that work", () => {
  assert.deepEqual(at(entry("github-actions", "directory: /")), []);
  assert.deepEqual(at(entry("npm", "directory: ./web/"), { "web/package.json": "{}" }), []);
  assert.deepEqual(at(entry("docker", "directory: images"), { "images/Dockerfile.base": "" }), []);
  assert.deepEqual(at(entry("pip", "directory: /")), []);
  assert.deepEqual(at(entry("npm", "directory: /new\n    target-branch: next")), []);
  assert.deepEqual(at(entry("npm", "directory: /gone\n    open-pull-requests-limit: 0")), [], "turned off");
  assert.deepEqual(at(entry("docker", "directory: /", "multi-ecosystem-group: all")), []);
});
