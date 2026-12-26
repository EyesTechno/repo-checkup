import { expressions, normalize } from "../src/workflow-expression-helpers.js";
import { ACTIONS, isObject, WORKFLOWS } from "../src/workflow.js";

const INPUT = /(?<![\w.*-])(?:github\.event\.)?inputs\.([a-z_][\w-]*)/g;

// The names of the inputs of an action, or the ones that a workflow has in any event.
function inputsOf({ runs, inputs, on }) {
  const lists = isObject(runs) ? [inputs] : [on?.workflow_call?.inputs, on?.workflow_dispatch?.inputs];
  return lists.filter(isObject).flatMap(Object.keys);
}

function check(file) {
  const { data } = file.yaml;
  if (!isObject(data)) return [];
  const names = inputsOf(data);
  const known = new Set(names.map((name) => name.toLowerCase()));
  const what = isObject(data.runs) ? "action" : "workflow";

  const found = new Map();
  for (const { text, line } of expressions(file, data, [])) {
    for (const [, name] of normalize(text).matchAll(INPUT)) {
      if (known.has(name)) continue;
      found.set(`${line} ${name}`, {
        file: file.path,
        line,
        message: `This ${what} has no input called "${name}", so inputs.${name} is always empty.`,
        fix: names.length
          ? `Correct the name or add it to "inputs". The ones here are: ${names.join(", ")}.`
          : 'Add it to "inputs", or remove this.',
      });
    }
  }
  return [...found.values()];
}

export default {
  id: "workflow-unknown-input",
  title: "Expression that reads an input that does not exist",
  severity: "error",
  files: [...WORKFLOWS, ...ACTIONS],
  // Files that end in .lock.yml are made by a program, with the same text for every event.
  run: ({ files }) => files.filter((file) => !/\.lock\.ya?ml$/.test(file.path)).flatMap(check),
};
