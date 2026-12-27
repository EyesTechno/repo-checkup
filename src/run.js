import { joinCauses } from "./cause-helpers.js";
import { matcher } from "./glob.js";
import { ignoreComments, ignoredBy } from "./ignore.js";
import { hideSecrets } from "./secret-helpers.js";

export const SEVERITIES = ["note", "warning", "error"];

// The checks one after the other, with what each one finds and the ignore comments that were needed.
class Run {
  findings = [];
  failures = [];
  #context;
  #options;
  #isSkipped;
  // The ignore comments that hid something, as "id line path", and the ids of the checks that ran.
  #used = new Set();
  #ran = new Set();

  constructor(context, options) {
    this.#context = context;
    this.#options = options;
    this.#isSkipped = matcher(options.ignore);
  }

  add(check) {
    let found;
    try {
      found = this.#ask(check);
    } catch (error) {
      this.failures.push({ check: check.id, error });
      return;
    }
    const kept = found.filter(({ file, line }) => this.#isWanted(check.id, file, line));
    // With a YAML alias, a check finds the same line once for each place that uses it.
    const unique = new Map();
    for (const finding of kept) {
      const key = JSON.stringify([finding.file, finding.line, finding.message]);
      if (!unique.has(key)) unique.set(key, finding);
    }
    for (const finding of unique.values()) this.findings.push(this.#complete(check, finding));
  }

  #ask(check) {
    const view = this.#context.only(check.files);
    if (check.last) view.ignoreComments = this.#comments();
    const found = check.run(view);
    if (!check.last) this.#ran.add(check.id);
    return found;
  }

  #isWanted(id, file, line) {
    if (this.#isSkipped(file)) return false;
    const comment = ignoredBy(this.#context.file(file)?.lines ?? [], line, id);
    if (comment) {
      this.#used.add(`${id} ${comment} ${file}`);
      return false;
    }
    const { changed } = this.#options;
    return !changed || changed.has(file);
  }

  #complete(check, { file, line, message, fix, severity, cause }) {
    const level = this.#options.severity[check.id] ?? severity ?? check.severity;
    return { check: check.id, severity: level, file, line: line ?? null, message, fix, cause };
  }

  // Every ignore comment with its state.
  #comments() {
    const files = this.#context.only(["**"]).files.filter(({ path }) => !this.#isSkipped(path));
    return files.flatMap((file) =>
      ignoreComments(file).map(({ id, line }) => {
        const state = this.#stateOf(id, `${id} ${line} ${file.path}`);
        return { file: file.path, line, id, state };
      }),
    );
  }

  // "used", "unused", "unknown" if no check has that name, or "skipped" if the check did not run.
  #stateOf(id, comment) {
    if (!this.#options.ids.includes(id)) return "unknown";
    if (this.#used.has(comment)) return "used";
    return this.#ran.has(id) ? "unused" : "skipped";
  }
}

const compare = (a, b) => Number(a > b) - Number(a < b);
const byPlace = (a, b) =>
  compare(a.file, b.file) || (a.line ?? 0) - (b.line ?? 0) || compare(a.check, b.check);

// Runs the checks and returns the findings, plus the checks that broke. `ids`
// are the names of all the checks that exist, also the ones that do not run.
// With `changed`, a set of paths, only the findings in those files are returned.
export function runChecks(checks, context, options = {}) {
  const { ignore = [], severity = {}, ids = checks.map(({ id }) => id), changed } = options;
  const run = new Run(context, { ignore, severity, ids, changed });
  // The last ones look at what the others did.
  for (const check of [...checks].sort((a, b) => Boolean(a.last) - Boolean(b.last))) run.add(check);
  // The only place where findings come out, for every format.
  const findings = joinCauses(run.findings.sort(byPlace)).map((finding) => ({
    ...finding,
    file: hideSecrets(finding.file),
    message: hideSecrets(finding.message),
    fix: hideSecrets(finding.fix),
  }));
  return { findings, failures: run.failures };
}

export const reaches = (findings, level) =>
  level !== "never" &&
  findings.some(({ severity }) => SEVERITIES.indexOf(severity) >= SEVERITIES.indexOf(level));
