import { inFolder, stepsWithOwnFiles } from "../src/workflow-files-helpers.js";
import { parseUses } from "../src/workflow-uses-helpers.js";
import { ACTIONS, jobs, stepLists, WORKFLOWS } from "../src/workflow.js";

// Steps that can bring the action from another place, or create it.
const CREATES = /\bgit (clone|checkout|switch|pull|submodule|restore)\b|\b(cp|mv|ln|rsync|tar|unzip|mkdir)\b/;
const creates = ({ step }) =>
  CREATES.test(step.run ?? "") || /download-artifact|\/cache\b/.test(step.uses ?? "");

// The steps that only have the files of this repository.
function stepsWithoutMore(steps) {
  const own = stepsWithOwnFiles(steps);
  const until = own.findIndex(creates);
  return until < 0 ? own : own.slice(0, until);
}

function missingAction(path, has) {
  // npm puts it there, in a step before this one.
  if (/^node_modules\//.test(path)) return;
  const names = ["action.yml", "action.yaml", "Dockerfile"];
  if (names.some((name) => has(inFolder(path, name)))) return;
  return !path || has(path)
    ? `There is no action.yml in ${path ? `"${path}"` : "the main folder"}, so this step fails.`
    : `The folder "${path}" is not in the repository, so this step fails.`;
}

function check(file, has) {
  const fix = "Correct the path. It starts at the top of the repository, not at this file.";
  const at = (path) => ({ file: file.path, line: file.yaml.line([...path, "uses"]) });

  const actions = stepLists(file).flatMap(({ id, steps }) => {
    const own = id === undefined ? [] : stepsWithoutMore(steps);
    return steps.flatMap((item) => {
      const { step, path } = item;
      const uses = parseUses(step.uses);
      if (uses?.kind === "repository" && uses.path.includes("@")) {
        return {
          ...at(path),
          message: `"$/" always means the same commit, so GitHub rejects "${step.uses}".`,
          fix: 'Remove the "@" and what follows.',
        };
      }
      const known = uses?.kind === "repository" || (uses?.kind === "workspace" && own.includes(item));
      const message = known && missingAction(uses.path, has);
      return message ? { ...at(path), message, fix } : [];
    });
  });

  const workflows = jobs(file).flatMap(({ job, path }) => {
    const uses = parseUses(job.uses);
    if (!uses || uses.kind === "remote" || has(uses.path)) return [];
    return {
      ...at(path),
      message: `There is no workflow in "${uses.path}", so GitHub rejects this file.`,
      fix: "Correct the path. It has to be a file in .github/workflows.",
    };
  });
  return [...actions, ...workflows];
}

export default {
  id: "workflow-missing-local-action",
  title: "Local action or workflow that does not exist",
  severity: "error",
  files: [...WORKFLOWS, ...ACTIONS],
  run: ({ files, has }) => files.flatMap((file) => check(file, has)),
};
