import { joinCauses } from "./cause-helpers.js";
import { matcher } from "./glob.js";
import { ignoreComments, ignoredBy } from "./ignore.js";
import { hideSecrets } from "./secret-helpers.js";

export const SEVERITIES = ["note", "warning", "error"];

// Every ignore comment with its state: "used", "unused", "unknown" if no check
// has that name, or "skipped" if the check did not run.
function commentsWith({ used, ran, ids, skipped }, context) {
  const files = context.only(["**"]).files.filter(({ path }) => !skipped(path));
  return files.flatMap((file) =>
    ignoreComments(file).map(({ id, line }) => {
      let state = "skipped";
      if (!ids.includes(id)) state = "unknown";
      else if (used.has(`${id} ${line} ${file.path}`)) state = "used";
      else if (ran.has(id)) state = "unused";
      return { file: file.path, line, id, state };
    }),
  );
}

// Runs the checks and returns the findings, plus the checks that broke. `ids`
// are the names of all the checks that exist, also the ones that do not run.
// With `changed`, a set of paths, only the findings in those files are returned.
export function runChecks(checks, context, options = {}) {
  const { ignore = [], severity = {}, ids = checks.map(({ id }) => id), changed } = options;
  const findings = [];
  const failures = [];
  const skipped = matcher(ignore);
  const used = new Set();
  const ran = new Set();

  for (const check of [...checks].sort((a, b) => Boolean(a.last) - Boolean(b.last))) {
    let found;
    try {
      const view = context.only(check.files);
      if (check.last) view.ignoreComments = commentsWith({ used, ran, ids, skipped }, context);
      found = check.run(view);
      if (!check.last) ran.add(check.id);
    } catch (error) {
      failures.push({ check: check.id, error });
      continue;
    }
    // With a YAML alias, a check finds the same line once for each place that uses it.
    const seen = new Set();
    for (const { file, line, message, fix, severity: own, cause } of found) {
      if (skipped(file)) continue;
      const comment = ignoredBy(context.file(file)?.lines ?? [], line, check.id);
      if (comment) {
        used.add(`${check.id} ${comment} ${file}`);
        continue;
      }
      if (changed && !changed.has(file)) continue;
      const key = JSON.stringify([file, line, message]);
      if (seen.has(key)) continue;
      seen.add(key);
      const level = severity[check.id] ?? own ?? check.severity;
      findings.push({ check: check.id, severity: level, file, line: line ?? null, message, fix, cause });
    }
  }

  const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  findings.sort(
    (a, b) => compare(a.file, b.file) || (a.line ?? 0) - (b.line ?? 0) || compare(a.check, b.check),
  );
  // The only place where findings come out, for every format.
  const shown = joinCauses(findings).map((finding) => ({
    ...finding,
    file: hideSecrets(finding.file),
    message: hideSecrets(finding.message),
    fix: hideSecrets(finding.fix),
  }));
  return { findings: shown, failures };
}

export const reaches = (findings, level) =>
  level !== "never" &&
  findings.some(({ severity }) => SEVERITIES.indexOf(severity) >= SEVERITIES.indexOf(level));
