import { owners } from "../src/workflow-owner-helpers.js";
import { parseUses } from "../src/workflow-uses-helpers.js";
import { ACTIONS, jobs, steps, WORKFLOWS } from "../src/workflow.js";

const BRANCH = /^(refs\/heads\/.+|main|master|develop|trunk|HEAD)$/;

// All its versions are branches, and its docs say to use this one.
const EXPECTED = new Set(["dtolnay/rust-toolchain"]);

// Every use of the action of someone else at a branch, as { file, line, uses }.
function branches(file, own) {
  return [...jobs(file).map(({ job, path }) => ({ step: job, path })), ...steps(file)]
    .map(({ step, path }) => ({ file, line: file.yaml.line([...path, "uses"]), uses: parseUses(step.uses) }))
    .filter(({ uses }) => uses?.kind === "remote" && BRANCH.test(uses.ref) && !EXPECTED.has(uses.name))
    .filter(({ uses }) => !own.has(uses.owner.toLowerCase()));
}

function run(context) {
  // With a lockfile, GitHub runs the commits that it lists.
  if (context.has(".github/workflows/actions.lock")) return [];
  const own = owners(context);
  // Actions of the same owner are fine, so it has to be known.
  if (!own.size) return [];

  const found = Map.groupBy(
    context.files.flatMap((file) => branches(file, own)),
    ({ uses }) => `${uses.name}@${uses.ref}`,
  );
  return [...found.values()].map(([{ file, line, uses }, ...others]) => {
    const more = others.length
      ? ` It is also in ${others.length} more place${others.length > 1 ? "s" : ""}.`
      : "";
    return {
      file: file.path,
      line,
      message: `${uses.name} follows the branch "${uses.ref}", so any change that its owner makes runs here right away.${more}`,
      fix: "Use a version, or the full id of a commit with the version in a comment.",
    };
  });
}

export default {
  id: "workflow-action-branch",
  title: "Action of someone else that follows a branch",
  severity: "warning",
  files: [...WORKFLOWS, ...ACTIONS],
  run,
};
