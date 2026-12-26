import { ACTIONS, jobs, steps, WORKFLOWS } from "../src/workflow.js";

// If there is something apart from one ${{ }}, the result is a text.
function isText(condition) {
  if (typeof condition !== "string") return false;
  const text = condition.trim();
  if (!/\$\{\{[\s\S]*\}\}/.test(text)) return false;
  // Texts inside of ${{ }} can have }} too, so take them out first.
  const bare = text.startsWith("${{") ? text.replace(/'(?:[^']|'')*'/g, "''") : text;
  return !/^\$\{\{(?:(?!\}\})[\s\S])*\}\}$/.test(bare);
}

function check(file) {
  const owners = [...jobs(file).map(({ job, path }) => ({ step: job, path })), ...steps(file)];
  return owners
    .filter(({ step }) => isText(step.if))
    .map(({ path }) => ({
      file: file.path,
      line: file.yaml.line([...path, "if"]),
      message: 'This "if" is always true, because the part outside of ${{ }} turns it into a text.',
      fix: "Put the whole condition inside one ${{ }}, or write it without them.",
    }));
}

export default {
  id: "workflow-always-true-if",
  title: "Condition that is always true",
  severity: "error",
  files: [...WORKFLOWS, ...ACTIONS],
  run: ({ files }) => files.flatMap(check),
};
