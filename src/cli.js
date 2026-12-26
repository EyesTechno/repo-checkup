import { appendFileSync, readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { loadChecks } from "./checks.js";
import { CONFIG_FILE, parseConfig } from "./config.js";
import { createContext } from "./context.js";
import { github } from "./formats/github.js";
import { json } from "./formats/json.js";
import { sarif } from "./formats/sarif.js";
import { summary } from "./formats/summary.js";
import { text } from "./formats/text.js";
import { changedPaths, createFacts, createReader, findRoot, trackedEntries } from "./git.js";
import { reaches, runChecks, SEVERITIES } from "./run.js";
import { hideSecrets } from "./secret-helpers.js";

const FORMATS = { text, json, github, sarif };
const LEVELS = [...SEVERITIES, "never"];

const HELP = `Usage: repo-checkup [folder] [options]

Checks the git repository in a folder, or in the current one.

  --format <name>     text, json, github or sarif (default: text)
  --json              the same as --format json
  --summary <file>    also add a Markdown table to a file, for GitHub Actions
  --fail-on <level>   exit with 1 from this severity up: note, warning, error
                      or never (default: error)
  --only <check>      run just this check; can be repeated
  --changed <commit>  report only the files changed since a commit or branch
  --list              list the checks
  --explain <check>   show the docs of a check
  --version           show the version
  --help              show this help

Exit codes: 0 fine, 1 problems found, 2 the checkup could not run.
`;

const OPTIONS = {
  format: { type: "string", default: "text" },
  json: { type: "boolean" },
  summary: { type: "string" },
  "fail-on": { type: "string", default: "error" },
  only: { type: "string", multiple: true, default: [] },
  changed: { type: "string" },
  list: { type: "boolean" },
  explain: { type: "string" },
  version: { type: "boolean" },
  help: { type: "boolean", short: "h" },
};

function oneOf(name, value, allowed) {
  if (!allowed.includes(value)) throw new Error(`${name} must be one of: ${allowed.join(", ")}`);
  return value;
}

async function checkup(args, stdout, stderr) {
  const { values, positionals } = parseArgs({ args, options: OPTIONS, allowPositionals: true });
  if (values.help) {
    stdout.write(HELP);
    return 0;
  }
  const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  if (values.version) {
    stdout.write(`${version}\n`);
    return 0;
  }

  const all = await loadChecks();
  if (values.list) {
    stdout.write(all.map(({ id, severity, title }) => `${id} (${severity}): ${title}\n`).join(""));
    return 0;
  }

  const ids = all.map(({ id }) => id);
  if (values.explain !== undefined) {
    const id = oneOf("--explain", values.explain, ids);
    stdout.write(readFileSync(new URL(`../docs/checks/${id}.md`, import.meta.url), "utf8"));
    return 0;
  }

  if (positionals.length > 1) throw new Error("only one folder can be checked at a time");
  const format = FORMATS[oneOf("--format", values.json ? "json" : values.format, Object.keys(FORMATS))];
  const level = oneOf("--fail-on", values["fail-on"], LEVELS);
  for (const id of values.only) oneOf("--only", id, ids);

  const root = findRoot(positionals[0] ?? ".");
  const read = createReader(root);
  const config = parseConfig(read(CONFIG_FILE), ids);
  const checks = all.filter(({ id }) =>
    values.only.length ? values.only.includes(id) : !config.off.includes(id),
  );
  const context = createContext(trackedEntries(root), read, createFacts(root));
  const changed = values.changed === undefined ? undefined : changedPaths(root, values.changed);
  const { findings, failures } = runChecks(checks, context, { ...config, ids, changed });

  const color = Boolean(stdout.isTTY) && !process.env.NO_COLOR;
  stdout.write(format({ findings, checks, files: context.paths.length, version, color }));
  if (values.summary) appendFileSync(values.summary, summary({ findings, checks }));
  for (const { check, error } of failures)
    stderr.write(hideSecrets(`repo-checkup: ${check} failed: ${error.stack}\n`));
  if (failures.length) return 2;
  return reaches(findings, level) ? 1 : 0;
}

export async function main(args, stdout, stderr) {
  try {
    return await checkup(args, stdout, stderr);
  } catch (error) {
    stderr.write(hideSecrets(`repo-checkup: ${error.message}\n`));
    return 2;
  }
}
