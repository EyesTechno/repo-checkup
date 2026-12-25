import { ACTIONS, steps } from "../src/workflow.js";

function check(file) {
  if (!/^composite$/i.test(file.yaml.data?.runs?.using ?? "")) return [];
  return steps(file)
    .filter(({ step }) => step.run !== undefined && step.shell === undefined)
    .map(({ path }) => ({
      file: file.path,
      line: file.yaml.line([...path, "run"]),
      message: 'This step has no "shell", so GitHub rejects the action.',
      fix: 'Add "shell: bash". In an action there is no default, unlike in a workflow.',
    }));
}

export default {
  id: "action-missing-shell",
  title: "Step of an action that does not say its shell",
  severity: "error",
  files: ACTIONS,
  run: ({ files }) => files.flatMap(check),
};
