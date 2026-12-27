import { isObject, triggers, WORKFLOWS } from "../src/workflow.js";

// Workflows that GitHub runs itself, with no file in the repository.
const BUILT_IN = /^(pages[- ]build[- ]and[- ]deployment|pages-build-deployment|codeql|dependabot\b.*|copilot\b.*)$/i;

// These have a meaning in the filter, so the entry is not just a name.
const PATTERN = /[*+?![\]\\]/;

function check(file, known) {
  const event = file.yaml.data.on;
  const run = isObject(event) && isObject(event.workflow_run) ? event.workflow_run : {};
  const names = Array.isArray(run.workflows) ? run.workflows : [run.workflows];
  // If one exists, the others can be the names that it has in other branches.
  const wrong = (name) =>
    typeof name === "string" && !PATTERN.test(name) && !BUILT_IN.test(name) && !known.has(name);
  if (!names.length || !names.every(wrong)) return [];

  const list = names.map((name) => `"${name}"`).join(" or ");
  const similar = [...known].find((other) => other.toLowerCase() === names[0].toLowerCase());
  const effect = triggers(file).length > 1 ? "only its other events start this one" : "this one never starts";
  return {
    file: file.path,
    line: file.yaml.line(["on", "workflow_run", "workflows"]),
    message: `No workflow here is called ${list}, so ${effect}.`,
    fix: similar
      ? `Write it as "${similar}". Capital letters count.`
      : 'Use the "name" at the top of the other workflow, not the name of its file.',
  };
}

function run({ files }) {
  // Without a name, a workflow is called like its path.
  if (files.some((file) => !file.yaml.data)) return [];
  const known = new Set(files.map((file) => String(file.yaml.data.name ?? file.path)));
  return files.flatMap((file) => check(file, known));
}

export default {
  id: "workflow-run-unknown-workflow",
  title: "Workflow that waits for one that does not exist",
  severity: "error",
  files: WORKFLOWS,
  run,
};
