import { expressions, normalize } from "../src/workflow-expression-helpers.js";
import { ACTIONS, isObject, WORKFLOWS } from "../src/workflow.js";

const INPUT = /(?<![\w.*-])(?:github\.event\.)?inputs\.([a-z_][\w-]*)/g;

// The names of the inputs of an action, or the ones that a workflow has in any event.
function inputsOf({ runs, inputs, on }) {
  const lists = isObject(runs) ? [inputs] : [on?.workflow_call?.inputs, on?.workflow_dispatch?.inputs];
  return [...new Set(lists.filter(isObject).flatMap(Object.keys))];
}

// The name as the file writes it, because expressions are read in lower case.
const written = (name, text) => new RegExp(`(?<![\\w-])${name}(?![\\w-])`, "i").exec(text)?.[0] ?? name;

// The name of a workflow, a job or a step. It is only shown, so an empty input breaks nothing.
const TITLE = /^(?:run-)?name$|^jobs\/[^/]+\/name$|\/(?:steps|parallel)\/\d+\/name$/;

function describe(name, { data, names, hasDefault, inTitle }) {
  const what = isObject(data.runs) ? "action" : "workflow";
  const start = `This ${what} has no input called "${name}", so`;
  if (hasDefault) {
    return {
      severity: "note",
      message: `${start} the value after "||" is always used.`,
      fix: 'Add it to "inputs", or leave only the other value.',
    };
  }
  const message = `${start} inputs.${name} is always empty.`;
  if (inTitle) return { severity: "note", message, fix: 'Add it to "inputs", or remove it from the name.' };
  const secrets = Object.keys(data.on?.workflow_call?.secrets ?? {});
  if (secrets.some((secret) => secret.toLowerCase() === name.toLowerCase())) {
    return {
      message,
      fix:
        `It is a secret, so read it with secrets.${name}. ` +
        'An "if" cannot read secrets: put it in the "env" of the job, and read env there.',
    };
  }
  return {
    message,
    fix: names.length
      ? `Correct the name or add it to "inputs". The ones here are: ${names.join(", ")}.`
      : 'Add it to "inputs", or remove this.',
  };
}

function check(file) {
  const { data } = file.yaml;
  if (!isObject(data)) return [];
  const names = inputsOf(data);
  const known = new Set(names.map((name) => name.toLowerCase()));

  const found = new Map();
  for (const { text, line, path } of expressions(file, data, [])) {
    const expression = normalize(text);
    for (const { 0: whole, 1: name, index } of expression.matchAll(INPUT)) {
      const key = `${line} ${name}`;
      const hasDefault = /^\s*\|\|/.test(expression.slice(index + whole.length));
      // Without a value to use instead it is worse, so that one stays.
      if (known.has(name) || (hasDefault && found.has(key))) continue;
      const use = { data, names, hasDefault, inTitle: TITLE.test(path.join("/")) };
      found.set(key, { file: file.path, line, ...describe(written(name, text), use) });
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
