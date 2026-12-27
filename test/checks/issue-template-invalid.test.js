import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/issue-template-invalid.js";
import { findings, lines } from "../context.js";

const at = (name, text) => ({ [`.github/ISSUE_TEMPLATE/${name}`]: text });
const form = (body) => at("bug.yml", `name: Bug report\ndescription: Something fails\nbody:\n${body}`);
const input = (label, id) =>
  `  - type: input\n${id ? `    id: ${id}\n` : ""}    attributes:\n      label: ${label}\n`;
const dropdown = (options) =>
  `  - type: dropdown\n    attributes:\n      label: OS\n      options: ${options}\n`;

test("templates without what GitHub needs", () => {
  assert.deepEqual(lines(check, at("bug.md", "# Bug\n")), [1]);
  assert.match(findings(check, at("bug.md", "---\nname: Bug report\n---\n"))[0].message, /no "about"/);
  assert.match(
    findings(check, at("bug.md", "---\nname:\nabout: ''\n---\n"))[0].message,
    /"name" and no "about"/,
  );
  assert.deepEqual(lines(check, at("bug.md", "---\nabout: A bug\nname: 버그\n---\n")), [3], "short name");
});

test("forms without what GitHub needs", () => {
  assert.match(findings(check, at("bug.yml", ""))[0].message, /"name" and no "description" and no "body"/);
  assert.match(findings(check, form("")).at(0).message, /no "body"/);
  assert.deepEqual(lines(check, form("  - type: markdown\n    attributes:\n      value: Hi\n")), [3]);
  assert.deepEqual(lines(check, at("bug.yml", "name: [\n")).length, 1);
});

test("fields that are wrong", () => {
  assert.deepEqual(lines(check, form("  - type: text\n    attributes:\n      label: A\n" + input("B"))), [4]);
  assert.deepEqual(lines(check, form("  - attributes:\n      label: A\n" + input("B"))), [4]);
  assert.deepEqual(lines(check, form("  - type: input\n    label: A\n")), [4]);
  assert.deepEqual(lines(check, form(input("A", "my id"))), [5]);
  assert.deepEqual(lines(check, form(input("A", "same") + input("B", "same"))), [9]);
  assert.deepEqual(lines(check, form(input("A") + input("A"))), [9]);
});

test("options that are wrong", () => {
  for (const options of ["[]", "[Mac, Mac]", "[Yes, Maybe]", "[Mac, None]"]) {
    assert.equal(findings(check, form(dropdown(options))).length, 1, options);
  }
  const boxes = (options) => form(dropdown(options).replace("dropdown", "checkboxes"));
  assert.equal(findings(check, boxes("[Mac]")).length, 1);
  assert.equal(findings(check, boxes("[{ label: Mac }, { label: Mac }]")).length, 1);
  assert.deepEqual(findings(check, boxes("[{ label: Mac }, { label: Linux }]")), []);
});

test("links without what GitHub needs", () => {
  const text = [
    "contact_links:",
    "  - name: Chat",
    "    url: https://example.com",
    "    about: Talk",
    "  - name: Security",
    "    about: Write",
  ].join("\n");
  const [finding, ...rest] = findings(check, at("config.yml", text));
  assert.equal(finding.line, 5);
  assert.match(finding.message, /no "url"/);
  assert.deepEqual(rest, []);
});

test("templates that work", () => {
  assert.deepEqual(
    findings(check, at("bug.md", "---\r\nname: 🐞 Bug\r\nabout: A bug\r\n---\r\n\r\nText\r\n")),
    [],
  );
  assert.deepEqual(findings(check, at("bug.md", "---\nname: Bug\nabout: A bug\n---\n")), []);
  const faq = at("faq.yml", "name: FAQ\ndescription: B\nbody:\n" + input("A"));
  assert.deepEqual(findings(check, { ...form(input("A")), ...faq }), []);
  assert.deepEqual(findings(check, at("config.yml", "blank_issues_enabled: false\n")), []);
  assert.deepEqual(findings(check, at("README.md", "# About these\n")), []);
  assert.deepEqual(findings(check, form(input("A", "a") + input("A", "b") + input("A"))), []);
  assert.deepEqual(findings(check, form(dropdown('["Yes", "No", 1.0, No idea, None of these]'))), []);
  assert.deepEqual(findings(check, form("  - type: upload\n    attributes:\n      label: Files\n")), []);
  assert.deepEqual(
    findings(check, { ".github/ISSUE_TEMPLATE.md": "Hello\n" }),
    [],
    "the old single template",
  );
});
