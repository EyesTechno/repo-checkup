import { expressions, normalize } from "../src/workflow-expression-helpers.js";
import { parseUses } from "../src/workflow-uses-helpers.js";
import { ACTIONS, isObject, jobs, stepLists, WORKFLOWS } from "../src/workflow.js";

const lower = (names) => new Set(names.map((name) => String(name).toLowerCase()));

// What is read from a context, such as { name: "build", output: "id" } in steps.build.outputs.id.
function reads(text, context) {
  const regexp = new RegExp(
    `(?<![\\w.*-])${context}\\.([a-z_][\\w-]*)(?:\\.outputs\\.([a-z_][\\w-]*))?`,
    "g",
  );
  return [...normalize(text).matchAll(regexp)].map(([, name, output]) => ({ name, output }));
}

function unknownSteps(file, steps, value, path) {
  const ids = lower(steps.map(({ step }) => step.id).filter(Boolean));
  return expressions(file, value, path).flatMap(({ text, line }) =>
    reads(text, "steps")
      .filter(({ name }) => !ids.has(name))
      .map(({ name }) => ({
        line,
        message: `No step here has the id "${name}", so steps.${name} is always empty.`,
        fix: ids.size ? `Correct the id. The ones here are: ${[...ids].join(", ")}.` : 'Add an "id" to the step.',
      })),
  );
}

const needsOf = (job) => lower([job.needs ?? []].flat());

// The jobs that finish before one starts, with the ones that its "needs" need. The
// docs of GitHub only promise the first ones, but the "if" of a job can read them all.
function jobsBefore(id, all) {
  const needs = new Map(all.map((other) => [other.id.toLowerCase(), needsOf(other.job)]));
  const found = new Set(needs.get(id));
  // What is added in the loop is visited too.
  for (const name of found) for (const other of needs.get(name) ?? []) found.add(other);
  return found;
}

// The names of the outputs of a job, or undefined if they are not known.
function outputsOf(job, fileAt) {
  let { outputs = {} } = job;
  if (job.uses !== undefined) {
    const uses = parseUses(job.uses);
    if (!uses || uses.kind === "remote") return;
    outputs = fileAt(uses.path)?.yaml.data?.on?.workflow_call?.outputs;
  }
  return isObject(outputs) ? lower(Object.keys(outputs)) : undefined;
}

const missingOutput = ({ name, output }) => ({
  message: `The job "${name}" has no output called "${output}", so this is always empty.`,
  fix: `Add ${output} to the "outputs" of that job, or correct the name.`,
});

function check(file, fileAt) {
  const all = jobs(file);
  const { data } = file.yaml;
  const outputs = new Map(all.map(({ id, job }) => [id.toLowerCase(), outputsOf(job, fileAt)]));
  const lacks = ({ name, output }) => output !== undefined && outputs.get(name)?.has(output) === false;

  const inSteps = stepLists(file).flatMap(({ id, job, path, steps }) => [
    ...unknownSteps(file, steps, job, path),
    ...(id === undefined ? unknownSteps(file, steps, data.outputs, ["outputs"]) : []),
  ]);

  const inNeeds = all.flatMap(({ id, job, path }) => {
    const needs = needsOf(job);
    const before = jobsBefore(id.toLowerCase(), all);
    return expressions(file, job, path).flatMap(({ text, line, path: at }) =>
      reads(text, "needs").flatMap((read) => {
        const isCondition = at.length === path.length + 1 && at.at(-1) === "if";
        if ((isCondition ? before : needs).has(read.name)) return lacks(read) ? { line, ...missingOutput(read) } : [];
        return {
          line,
          message: `This job does not have "${read.name}" in its "needs", so needs.${read.name} is always empty.`,
          fix: outputs.has(read.name) ? `Add ${read.name} to "needs".` : "Use the id of a job of this workflow.",
        };
      }),
    );
  });

  const shared = ["on", "workflow_call", "outputs"];
  const inOutputs = expressions(file, data?.on?.workflow_call?.outputs, shared).flatMap(({ text, line }) =>
    reads(text, "jobs").flatMap((read) => {
      if (outputs.has(read.name)) return lacks(read) ? { line, ...missingOutput(read) } : [];
      return {
        line,
        message: `There is no job "${read.name}" in this workflow, so this output is always empty.`,
        fix: "Use the id of a job of this workflow.",
      };
    }),
  );

  const unique = new Map(
    [...inSteps, ...inNeeds, ...inOutputs].map((found) => [`${found.line} ${found.message}`, found]),
  );
  return [...unique.values()].map((found) => ({ file: file.path, ...found }));
}

export default {
  id: "workflow-unknown-output",
  title: "Expression that reads a step or a job that is not there",
  severity: "error",
  files: [...WORKFLOWS, ...ACTIONS],
  run: ({ files, file: fileAt }) => files.flatMap((file) => check(file, fileAt)),
};
