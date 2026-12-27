import { isStepWithoutStrangers } from "./workflow-stranger-helpers.js";
import { isObject, stepLists, triggers } from "./workflow.js";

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
export function printed(expression) {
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

// github.head_ref is empty unless the event is about a pull request, or is not known.
function hasHeadRef(file) {
  const events = triggers(file);
  return !events.length || events.some((event) => /^(pull_request|workflow_call$)/.test(event));
}

// What the author of a pull request chooses. Anyone can comment on it, so that is not here.
const FROM_AUTHOR = /^github\.(?:head_ref$|event\.pull_request\.)/;

// The value in an expression that a stranger chooses and ends up in the text of a step, or undefined.
export function untrustedValue(expression, file, owner, item) {
  const text = printed(expression);
  const whole = /\btojson\(\s*(github(?:\.[\w*-]+)*)\s*\)/.exec(text)?.[1];
  if (whole && UNTRUSTED.some((value) => value.startsWith(`${whole}.`))) return whole;
  const found = (text.match(new RegExp(REFERENCE, "g")) ?? []).filter(
    (value) => UNTRUSTED.includes(value) && (value !== "github.head_ref" || hasHeadRef(file)),
  );
  return found.find((value) => !(FROM_AUTHOR.test(value) && isStepWithoutStrangers(file, owner, item)));
}

// If only people with access can start a workflow, there is no text from strangers.
function isPrivate(file) {
  const events = triggers(file);
  return events.length > 0 && events.every((event) => ["schedule", "workflow_dispatch"].includes(event));
}

// What `check` finds in each step that can get text from strangers. It gets the file, the
// job or action that has the step, and the step.
export function checkOpenSteps(files, check) {
  const open = files.filter((file) => !isPrivate(file));
  return open.flatMap((file) =>
    stepLists(file).flatMap((owner) => owner.steps.flatMap((item) => check(file, owner, item))),
  );
}

// The path of the script that a step runs, or null.
export function scriptPath({ step, path }) {
  if (typeof step.run === "string") return [...path, "run"];
  const isScript = /^actions\/github-script@/i.test(step.uses ?? "");
  return isScript && typeof step.with?.script === "string" ? [...path, "with", "script"] : null;
}

// The variables of a step whose text a stranger chooses, as a map from name to value.
export function untrustedEnv(file, owner, item) {
  const found = new Map();
  // The closest one wins.
  for (const env of [file.yaml.data?.env, owner.job.env, item.step.env]) {
    for (const [name, text] of Object.entries(isObject(env) ? env : {})) {
      const values = [...String(text).matchAll(/\$\{\{([\s\S]*?)\}\}/g)].map((match) =>
        untrustedValue(match[1], file, owner, item),
      );
      found.set(name, values.find(Boolean));
    }
  }
  return new Map([...found].filter(([, value]) => value));
}
