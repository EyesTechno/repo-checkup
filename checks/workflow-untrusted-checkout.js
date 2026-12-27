import { normalize } from "../src/workflow-expression-helpers.js";
import { parseUses, versionOf } from "../src/workflow-uses-helpers.js";
import { isObject, stepLists, triggers, WORKFLOWS } from "../src/workflow.js";

const TRUSTED = ["pull_request_target", "workflow_run"];

// Inputs of actions/checkout that bring the code of a pull request from a fork.
const REF =
  /refs\/pull\/|github\.event\.pull_request\.(head\.sha|merge_commit_sha)|github\.event\.workflow_run\.(head_sha|head_commit\.id)/;
const REPOSITORY = /github\.event\.(pull_request\.head\.repo|workflow_run\.head_repository)\./;

// Conditions that can leave out the code of strangers.
const GUARD =
  /head\.repo|head_repository|\.user\.|author_association|(triggering_)?actor|label|workflow_run\.event|event_name|permission|approved/;
// An earlier step can decide it, as in steps.gate.outputs.run == 'true'. One that looks for a cache does not.
const DECIDED = /\b(?:steps|needs)\.[\w-]+\.outputs\.(?!cache)/;
const isGuarded = (condition = "") => [GUARD, DECIDED].some((part) => part.test(normalize(String(condition))));

// Commands that run code or settings of the folder they are in.
const RUNS =
  /(^|[\s;&|(])(npm|npx|pnpm|yarn|bun|make|cmake|cargo|go (run|test|build|generate)|pip3?|poetry|uv|tox|pytest|python3? [\w./-]+\.py|node [\w./-]+|ruby|bundle|rake|mvn|gradle|composer|php|(ba|z)?sh [\w./-]+|\.{0,2}\/[\w./-]+)/m;

const texts = (value) => JSON.stringify(value ?? "").toLowerCase();

// If a pull request can start the workflows that this one waits for.
function followsPullRequests(file, files) {
  const names = [file.yaml.data.on?.workflow_run?.workflows ?? []].flat();
  return files.some(
    (other) =>
      names.includes(other.yaml.data?.name ?? other.path) &&
      triggers(other).some((event) => ["pull_request", "pull_request_target"].includes(event)),
  );
}

// If the job has something to lose: a secret, or a token that can write.
function isPowerful(file, job) {
  const { data } = file.yaml;
  const permissions = job.permissions ?? data.permissions;
  const canWrite = !isObject(permissions) || Object.values(permissions).includes("write");
  const secrets = `${texts(job)} ${texts(data.env)}`.match(/secrets(\.\w+|\[)/g) ?? [];
  return (canWrite && permissions !== "read-all") || secrets.some((name) => name !== "secrets.github_token");
}

// The first version of each one that refuses that code. From v7 on, all do.
const REFUSES = { 2: 8, 3: 7, 4: 4, 5: 1, 6: 1 };

function refuses(step, ref) {
  if (String(step.with["allow-unsafe-pr-checkout"]) === "true") return false;
  const [major, minor] = versionOf(ref) ?? [];
  return major >= 7 || (major >= 2 && (minor === undefined || minor >= REFUSES[major]));
}

function checkJob(file, { job, steps }, all) {
  const needed = [job.needs ?? []].flat().map((id) => all[id]);
  if (job.environment || [job, ...needed].some((item) => isGuarded(item?.if))) return [];

  return steps.flatMap(({ step, path }, i) => {
    const uses = parseUses(step.uses);
    if (uses?.name !== "actions/checkout" || !isObject(step.with)) return [];
    const { ref = "", repository = "" } = step.with;
    if (!REF.test(normalize(String(ref))) && !REPOSITORY.test(normalize(String(repository)))) return [];
    if (/event_name/.test(ref) || isGuarded(step.if)) return [];

    const at = { file: file.path, line: file.yaml.line([...path, "uses"]) };
    if (refuses(step, uses.ref)) {
      return {
        ...at,
        message:
          "In this event, actions/checkout refuses the code of pull requests from forks, so this fails for them.",
        fix: 'Use "on: pull_request" for what needs that code, or read the changes with the API of GitHub.',
      };
    }
    const runs = steps
      .slice(i + 1)
      .some(({ step }) => RUNS.test(step.run ?? "") || parseUses(step.uses)?.kind === "workspace");
    if (!runs || !isPowerful(file, job)) return [];
    return {
      ...at,
      message:
        "This runs the code of a pull request, which anyone can send, with the secrets and the token of the repository.",
      fix: 'Run that code in a workflow with "on: pull_request", which has no secrets for forks.',
    };
  });
}

function check(file, files) {
  const events = triggers(file).filter((event) => TRUSTED.includes(event));
  if (!events.length || (!events.includes(TRUSTED[0]) && !followsPullRequests(file, files))) return [];
  return stepLists(file).flatMap((owner) => checkJob(file, owner, file.yaml.data.jobs ?? {}));
}

export default {
  id: "workflow-untrusted-checkout",
  title: "Trusted workflow that takes the code of a pull request",
  severity: "error",
  files: WORKFLOWS,
  run: ({ files }) => files.flatMap((file) => check(file, files)),
};
