import { matcher } from "./glob.js";
import { isIgnored } from "./ignore.js";

export const SEVERITIES = ["note", "warning", "error"];

// Runs the checks and returns the findings, plus the checks that broke.
export function runChecks(checks, context, { ignore = [], severity = {} } = {}) {
  const findings = [];
  const failures = [];
  const skipped = matcher(ignore);

  for (const check of checks) {
    let found;
    try {
      found = check.run(context.only(check.files));
    } catch (error) {
      failures.push({ check: check.id, error });
      continue;
    }
    const level = severity[check.id] ?? check.severity;
    for (const { file, line, message, fix } of found) {
      if (skipped(file)) continue;
      if (isIgnored(context.file(file)?.lines ?? [], line, check.id)) continue;
      findings.push({ check: check.id, severity: level, file, line: line ?? null, message, fix });
    }
  }

  const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  findings.sort(
    (a, b) => compare(a.file, b.file) || (a.line ?? 0) - (b.line ?? 0) || compare(a.check, b.check),
  );
  return { findings, failures };
}

export const reaches = (findings, level) =>
  level !== "never" &&
  findings.some(({ severity }) => SEVERITIES.indexOf(severity) >= SEVERITIES.indexOf(level));
