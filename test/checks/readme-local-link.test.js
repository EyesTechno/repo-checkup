import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/readme-local-link.js";
import { findings, lines } from "../context.js";

const readme = (targets) => ({ "README.md": targets.map((target) => `![a](${target})`).join("\n") });

test("places on one computer", () => {
  const targets = [
    "file:///Users/ada/app/a.png",
    "C:\\Users\\ada\\a.png",
    "<D:/My files/a.png>",
    "http://localhost:3000/logo.svg",
    "http://127.0.0.1/a.png?v=2",
  ];
  assert.deepEqual(lines(check, readme(targets)), [1, 2, 3, 4, 5]);
  assert.deepEqual(lines(check, { "README.md": '\n<img alt="a" src="file:///a.png">' }), [2]);
});

test("does not repeat the path, which can have the name of a person", () => {
  const [{ message, fix }] = findings(check, readme(["file:///Users/ada/a.png"]));
  assert.doesNotMatch(message + fix, /ada/);
});

test("links that are right", () => {
  const targets = [
    "docs/a.png",
    "https://example.com/a.png",
    "http://localhost:3000",
    "http://localhost:3000/admin",
  ];
  assert.deepEqual(findings(check, readme([...targets, "mailto:a@example.com"])), []);
  assert.deepEqual(
    findings(check, { "README.md": "Open `file:///a.png` or file:///b.png\n\n```\n[a](file:///c)\n```" }),
    [],
  );
});
