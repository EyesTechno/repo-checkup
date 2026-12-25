import { ACTIONS, steps, WORKFLOWS } from "../src/workflow.js";

// Values that anyone who opens an issue or a pull request can choose.
const UNTRUSTED = [
  "github.head_ref",
  "github.event.issue.title",
  "github.event.issue.body",
  "github.event.pull_request.title",
  "github.event.pull_request.body",
  "github.event.pull_request.head.ref",
  "github.event.pull_request.head.label",
  "github.event.pull_request.head.repo.default_branch",
  "github.event.comment.body",
  "github.event.review.body",
  "github.event.review_comment.body",
  "github.event.discussion.title",
  "github.event.discussion.body",
  "github.event.pages.*.page_name",
  "github.event.commits.*.message",
  "github.event.commits.*.author.name",
  "github.event.commits.*.author.email",
  "github.event.head_commit.message",
  "github.event.head_commit.author.name",
  "github.event.head_commit.author.email",
  "github.event.workflow_run.head_branch",
  "github.event.workflow_run.head_commit.message",
  "github.event.workflow_run.head_commit.author.name",
  "github.event.workflow_run.head_commit.author.email",
];

const REFERENCE = String.raw`github(?:\.[\w*-]+)+`;

// Leaves only the parts of an expression whose text ends up in the script.
function printed(expression) {
  return (
    expression
      .toLowerCase()
      .replace(/\[\s*'([\w-]+)'\s*\]/g, ".$1")
      .replace(/\[\s*(?:\d+|\*)\s*\]/g, ".*")
      .replace(/'(?:[^']|'')*'/g, "''")
      // These give true, false or a hash.
      .replace(/\b(?:contains|startswith|endswith|hashfiles)\((?:[^()]|\([^()]*\))*\)/g, "''")
      .replace(new RegExp(`${REFERENCE}\\s*(?:[=!]=|[<>]=?)`, "g"), "")
      .replace(new RegExp(`(?:[=!]=|[<>]=?)\\s*${REFERENCE}`, "g"), "")
  );
}

function untrustedValue(expression) {
  const text = printed(expression);
  const whole = /\btojson\(\s*(github(?:\.[\w*-]+)*)\s*\)/.exec(text)?.[1];
  if (whole && UNTRUSTED.some((value) => value.startsWith(`${whole}.`))) return whole;
  return (text.match(new RegExp(REFERENCE, "g")) ?? []).find((value) => UNTRUSTED.includes(value));
}

function scriptPath({ step, path }) {
  if (typeof step.run === "string") return [...path, "run"];
  const isScript = /^actions\/github-script@/i.test(step.uses ?? "");
  return isScript && typeof step.with?.script === "string" ? [...path, "with", "script"] : null;
}

function check(file) {
  return steps(file)
    .map(scriptPath)
    .filter(Boolean)
    .flatMap((path) => file.yaml.matches(path, /\$\{\{([\s\S]*?)\}\}/g))
    .map(({ match, line }) => ({ line, value: untrustedValue(match[1]) }))
    .filter(({ value }) => value)
    .map(({ line, value }) => ({
      file: file.path,
      line,
      message: `Anyone can choose the text of ${value}, and here it becomes part of the script, so they can run commands.`,
      fix: 'Put the value in "env" and read the variable in the script, for example "$TITLE" with quotes.',
    }));
}

export default {
  id: "workflow-script-injection",
  title: "Script that includes text written by strangers",
  severity: "error",
  files: [...WORKFLOWS, ...ACTIONS],
  run: ({ files }) => files.flatMap(check),
};
