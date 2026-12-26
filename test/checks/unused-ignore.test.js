import assert from "node:assert/strict";
import test from "node:test";
import other from "../../checks/readme-broken-link.js";
import check from "../../checks/unused-ignore.js";
import { runChecks } from "../../src/run.js";
import { contextOf } from "../context.js";

const ignore = (id) => `<!-- repo-checkup-ignore: ${id} -->`;

function found(files, { checks = [check, other], ...options } = {}) {
  const ids = [check.id, other.id, "turned-off"];
  const { findings, failures } = runChecks(checks, contextOf(files), { ids, ...options });
  assert.deepEqual(failures, []);
  return findings;
}

test("a comment that hides something is fine", () => {
  assert.deepEqual(found({ "README.md": `${ignore(other.id)}\n[a](a.md)\n` }), []);
  assert.deepEqual(found({ "README.md": `[a](a.md) ${ignore(other.id)}\n` }), []);
});

test("a comment that hides nothing", () => {
  const [finding, ...rest] = found({ "README.md": `Text\n${ignore(other.id)}\nText\n` });
  assert.equal(finding.check, check.id);
  assert.equal(finding.line, 2);
  assert.match(finding.message, /finds nothing here any more/);
  assert.deepEqual(rest, []);
});

test("a name that does not exist", () => {
  const [finding] = found({ "a.yml": "a: 1 # repo-checkup-ignore: nope\n" });
  assert.match(finding.message, /no check with that name/);
  assert.deepEqual(found({ "test/a.yml": "# repo-checkup-ignore: nope" }), []);
});

test("examples in guides", () => {
  const yaml = "```yaml\n# repo-checkup-ignore: some-check\n```\n";
  assert.deepEqual(found({ "guide.md": yaml }), []);
  assert.deepEqual(found({ "guide.md": `\`\`\`html\n${ignore("some-check")}\n\`\`\`\n` }), []);
  assert.equal(found({ "guide.md": `${yaml}\n${ignore("some-check")}\n` }).length, 1);
});

test("checks that did not run are not judged", () => {
  assert.deepEqual(found({ "a.yml": "# repo-checkup-ignore: turned-off" }), []);
  assert.deepEqual(found({ "README.md": ignore(other.id) }, { checks: [check] }), []);
  assert.deepEqual(found({ "README.md": ignore(other.id) }, { ignore: ["README.md"] }), []);
});
