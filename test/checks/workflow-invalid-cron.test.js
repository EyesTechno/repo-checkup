import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/workflow-invalid-cron.js";
import { findings, lines } from "../context.js";

const workflow = (cron) => ({ ".github/workflows/a.yml": `on:\n  schedule:\n    - cron: "${cron}"\n` });
const message = (cron) => findings(check, workflow(cron))[0]?.message ?? "";

test("schedules that GitHub rejects", () => {
  for (const [cron, expected] of [
    ["0 24 * * *", /"24" is not valid as the hour/],
    ["60 * * * *", /minute/],
    ["0 0 0 * *", /day of the month/],
    ["0 0 1 13 *", /month/],
    ["0 0 * * MONDAY", /day of the week/],
    ["*/0 * * * *", /minute/],
    ["*/00 * * * *", /minute/],
    ["0 0 ? * 1", /day of the month/],
    ["0 0 L * *", /day of the month/],
    ["0 0 * * 1,", /day of the week/],
    ["0 0 * *", /has 4 fields/],
    ["0 0 0 * * *", /has 6 fields/],
    ["@daily", /does not support/],
  ]) {
    assert.match(message(cron), expected, cron);
  }
});

test("days that do not exist", () => {
  assert.match(message("0 0 30 2 *"), /never happens/);
  assert.match(message("0 0 31 4,6,9,11 *"), /never happens/);
  assert.equal(message("0 0 29 2 *"), "");
  assert.equal(message("0 0 31 * *"), "");
  assert.equal(message("0 0 30 2 1"), "");
});

test("schedules that work", () => {
  for (const cron of [
    "0 0 * * *",
    "  17  4 * * 1-5 ",
    "*/15 9-17 * jan-MAR Mon,fri",
    "20/15 * * * *",
    "0 0 1,15 */3 *",
    "0 0 * * 7",
  ]) {
    assert.equal(message(cron), "", cron);
  }
});

test("each one has its line, and other events are left alone", () => {
  const text =
    "on:\n  push:\n  schedule:\n    - cron: 0 0 * * *\n    - timezone: Europe/Madrid\n      cron: 0 99 * * *\n";
  assert.deepEqual(lines(check, { ".github/workflows/a.yml": text }), [6]);
  assert.deepEqual(lines(check, { ".github/workflows/a.yml": "on: [push, schedule]\n" }), []);
});
