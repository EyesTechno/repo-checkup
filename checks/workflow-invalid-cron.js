import { isObject, WORKFLOWS } from "../src/workflow.js";

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const LONGEST = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

const FIELDS = [
  { name: "minute", min: 0, max: 59, range: "0 to 59" },
  { name: "hour", min: 0, max: 23, range: "0 to 23" },
  { name: "day of the month", min: 1, max: 31, range: "1 to 31" },
  { name: "month", min: 1, max: 12, range: "1 to 12, or JAN to DEC", names: MONTHS },
  // 7 is not documented, but it is Sunday in most programs.
  { name: "day of the week", min: 0, max: 7, range: "0 to 6, or SUN to SAT", names: DAYS },
];

function number(text, { min, names }) {
  const index = names?.indexOf(text.toLowerCase()) ?? -1;
  return index >= 0 ? index + min : /^\d+$/.test(text) ? Number(text) : NaN;
}

// The numbers of a field, or undefined if a part of it is not valid.
function values(text, field) {
  const all = new Set();
  for (const part of text.split(",")) {
    const [, from, to, step] = /^(\*|\w+)(?:-(\w+))?(?:\/(\d+))?$/.exec(part) ?? [];
    if (from === undefined || (from === "*" && to) || Number(step) === 0) return;
    const first = from === "*" ? field.min : number(from, field);
    const last = to ? number(to, field) : from === "*" || step ? field.max : first;
    if (![first, last].every((value) => value >= field.min && value <= field.max)) return;
    for (let value = first; value <= last; value += Number(step ?? 1)) all.add(value);
  }
  return all;
}

function problem(cron) {
  if (typeof cron !== "string") return;
  const text = cron.trim();
  if (text.startsWith("@")) {
    return {
      message: `GitHub does not support "${text}".`,
      fix: 'Write the five fields, such as "17 4 * * *".',
    };
  }
  const parts = text.split(/\s+/);
  if (parts.length !== 5) {
    return {
      message: `The schedule "${text}" has ${parts.length} fields and needs 5, so GitHub rejects it.`,
      fix: "Write minute, hour, day of the month, month and day of the week.",
    };
  }
  const read = parts.map((part, i) => values(part, FIELDS[i]));
  const wrong = read.indexOf(undefined);
  if (wrong >= 0) {
    const { name, range } = FIELDS[wrong];
    return {
      message: `In the schedule "${text}", "${parts[wrong]}" is not valid as the ${name}, so GitHub rejects it.`,
      fix: `Use ${range}, with "*", ",", "-" and "/" if needed.`,
    };
  }
  const [, , days, months] = read;
  const possible = [...months].some((month) => [...days].some((day) => day <= LONGEST[month - 1]));
  // With a day of the week too, it runs on those days.
  if (!possible && days.size && months.size && parts[4] === "*") {
    return {
      message: `The schedule "${text}" never happens, because no such day exists.`,
      fix: "Correct the day of the month or the month.",
    };
  }
}

function check(file) {
  const on = file.yaml.data?.on;
  const list = isObject(on) && Array.isArray(on.schedule) ? on.schedule : [];
  return list.flatMap((item, i) => {
    const found = problem(item?.cron);
    return found ? { file: file.path, line: file.yaml.line(["on", "schedule", i, "cron"]), ...found } : [];
  });
}

export default {
  id: "workflow-invalid-cron",
  title: "Schedule that is not valid or never happens",
  severity: "error",
  files: WORKFLOWS,
  run: ({ files }) => files.flatMap(check),
};
