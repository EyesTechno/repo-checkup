import { appendFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { checkup } from "./checkup.js";
import { loadChecks, readDocs } from "./checks.js";
import { github } from "./formats/github.js";
import { json } from "./formats/json.js";
import { sarif } from "./formats/sarif.js";
import { summary } from "./formats/summary.js";
import { text } from "./formats/text.js";
import { findRoot } from "./git.js";
import { reaches, SEVERITIES } from "./run.js";
import { hideSecrets } from "./secret-helpers.js";
import { version } from "./version.js";

const FORMATS = { text, json, github, sarif };
const LEVELS = [...SEVERITIES, "never"];

const HELP = `Usage: repo-checkup [folder] [options]
       repo-checkup mcp [folder...]

Checks the git repository in a folder, or in the current one. With "mcp" first,
it is an MCP server that can read the repositories in those folders.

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

// The names that share the most words with one that does not exist.
function similarNames(wrong, ids) {
  const words = wrong.split("-").filter((word) => word.length > 2);
  const shared = (id) => words.filter((word) => id.includes(word)).length;
  return ids
    .filter((id) => shared(id) > 0)
    .sort((a, b) => shared(b) - shared(a))
    .slice(0, 3);
}

// There are too many checks to write them all in an error.
function checkName(option, id, ids) {
  if (ids.includes(id)) return id;
  const similar = similarNames(id, ids);
  const hint = similar.length ? ` Did you mean ${similar.join(", ")}?` : "";
  throw new Error(`${option}: there is no check called "${id}".${hint} --list shows them all`);
}

async function startServer(args, stderr) {
  const { positionals } = parseArgs({ args, options: {}, allowPositionals: true });
  // Loaded here because nothing else needs it.
  const { serve } = await import("./mcp.js");
  await serve(positionals, stderr);
}

// What the options that check nothing print, or undefined if there are none.
async function information(values) {
  if (values.help) return HELP;
  if (values.version) return `${version}\n`;
  if (!values.list && values.explain === undefined) return undefined;
  const all = await loadChecks();
  if (values.list) return all.map(({ id, severity, title }) => `${id} (${severity}): ${title}\n`).join("");
  const ids = all.map(({ id }) => id);
  return readDocs(checkName("--explain", values.explain, ids));
}

// Checks a folder, prints what it finds and returns the exit code.
async function checkFolder(folder, values, stdout, stderr) {
  const all = await loadChecks();
  const ids = all.map(({ id }) => id);
  const format = FORMATS[oneOf("--format", values.json ? "json" : values.format, Object.keys(FORMATS))];
  const level = oneOf("--fail-on", values["fail-on"], LEVELS);
  for (const id of values.only) checkName("--only", id, ids);

  const { checks, files, findings, failures } = checkup(findRoot(folder), all, {
    only: values.only,
    since: values.changed,
  });

  const color = Boolean(stdout.isTTY) && !process.env.NO_COLOR;
  stdout.write(format({ findings, checks, files, version, color }));
  if (values.summary) appendFileSync(values.summary, summary({ findings, checks }));
  for (const { check, error } of failures)
    stderr.write(hideSecrets(`repo-checkup: ${check} failed: ${error.stack}\n`));
  if (failures.length) return 2;
  return reaches(findings, level) ? 1 : 0;
}

async function run(args, stdout, stderr) {
  // Only as the first argument. For a folder with that name, write ./mcp.
  if (args[0] === "mcp" && !args.includes("--help") && !args.includes("-h")) {
    await startServer(args.slice(1), stderr);
    return 0;
  }
  const { values, positionals } = parseArgs({ args, options: OPTIONS, allowPositionals: true });
  const answer = await information(values);
  if (answer !== undefined) {
    stdout.write(answer);
    return 0;
  }
  if (positionals.length > 1) throw new Error("only one folder can be checked at a time");
  return checkFolder(positionals[0] ?? ".", values, stdout, stderr);
}

export async function main(args, stdout, stderr) {
  try {
    return await run(args, stdout, stderr);
  } catch (error) {
    stderr.write(hideSecrets(`repo-checkup: ${error.message}\n`));
    return 2;
  }
}
