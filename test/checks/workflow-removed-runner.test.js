import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/workflow-removed-runner.js";
import { findings, lines } from "../context.js";

const at = (...text) =>
  lines(check, { ".github/workflows/a.yml": ["on: push", "jobs:", ...text].join("\n") });
const runsOn = (value) => at("  a:", `    runs-on: ${value}`).length === 1;

test("images that no longer exist", () => {
  for (const value of [
    "ubuntu-20.04",
    "Ubuntu-18.04",
    "windows-2019",
    "macos-13-large",
    "macos-14-xlarge",
    "[macos-12]",
    "{ labels: macos-14 }",
    "${{ github.event_name == 'push' && 'ubuntu-20.04' || 'ubuntu-latest' }}",
  ]) {
    assert.ok(runsOn(value), value);
  }
});

test("other runners", () => {
  for (const value of [
    "ubuntu-latest",
    "ubuntu-22.04",
    "macos-15-intel",
    "windows-2022",
    "my-ubuntu-20.04",
    "[self-hosted, ubuntu-20.04]",
    "{ group: old, labels: ubuntu-20.04 }",
    "${{ inputs.runner }}",
    "${{ inputs.os == 'ubuntu-20.04' && 'a' || 'b' }}",
    "1",
  ]) {
    assert.ok(!runsOn(value), value);
  }
});

test("values of the matrix, with their line", () => {
  const text = [
    "  a:",
    "    runs-on: ${{ matrix.os }}",
    "    strategy:",
    "      matrix:",
    "        os:",
    "          - ubuntu-latest",
    "          - macos-13",
    "          - [self-hosted, macos-12]",
    "        include:",
    "          - os: windows-2019",
    "          - other: windows-2019",
    "        exclude:",
    "          - os: ubuntu-20.04",
    "  b:",
    "    runs-on: ${{ matrix.target.os }}",
    "    strategy:",
    "      matrix:",
    "        target:",
    "          - { os: ubuntu-20.04 }",
    "          - other",
  ];
  assert.deepEqual(at(...text), [9, 12, 21]);
});

test("other ways to use a value of the matrix", () => {
  for (const [value, item] of [
    ["${{ matrix['os'] }}", "ubuntu-20.04"],
    ["ubuntu-${{ matrix.os }}", "20.04"],
    ["macos-${{ matrix.os }}-large", "13"],
  ]) {
    const text = [
      "  a:",
      `    runs-on: ${value}`,
      "    strategy:",
      "      matrix:",
      `        os: [${item}, other]`,
    ];
    assert.deepEqual(at(...text), [7], value);
  }
});

test("a matrix that is not known", () => {
  assert.deepEqual(at("  a:", "    runs-on: ${{ matrix.os }}"), []);
  const text = [
    "  a:",
    "    runs-on: ${{ matrix.os }}",
    "    strategy:",
    "      matrix: ${{ fromJSON(inputs.m) }}",
  ];
  assert.deepEqual(at(...text), []);
});

test("the message says when and the fix what to use", () => {
  const text = "on: push\njobs:\n  a:\n    runs-on: macos-13\n";
  const [finding] = findings(check, { ".github/workflows/a.yml": text });
  assert.match(finding.message, /macos-13 .*December 2025/);
  assert.match(finding.fix, /macos-15/);
});

test("one finding for each runner, with its other places", () => {
  const job = (name, runner) => `  ${name}:\n    runs-on: ${runner}\n`;
  const text = `on: push\njobs:\n${job("a", "macos-13")}${job("b", "macos-13")}${job("c", "macos-12")}`;
  const all = findings(check, { ".github/workflows/a.yml": text });
  assert.equal(all.length, 2);
  assert.match(all[0].message, /so this job cannot start\. The same happens in line 6\.$/);
  assert.match(all[1].message, /macos-12/);
});

test("jobs that are turned off", () => {
  for (const off of ["false", "'false'", "${{ false }}"])
    assert.deepEqual(at("  a:", `    if: ${off}`, "    runs-on: macos-13"), [], off);
  assert.deepEqual(at("  a:", "    if: github.ref == 'false'", "    runs-on: macos-13"), [5]);
});
