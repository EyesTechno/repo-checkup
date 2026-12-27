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

// The finding for an output that a known job does not have, in a list that is empty if it
// has it. `outputs` are the ones of each job.
function missingOutput({ name, output }, line, outputs) {
  if (output === undefined || outputs.get(name)?.has(output) !== false) return [];
  return [
    {
      line,
      message: `The job "${name}" has no output called "${output}", so this is always empty.`,
      fix: `Add ${output} to the "outputs" of that job, or correct the name.`,
    },
  ];
}

const wrongSteps = (file) =>
  stepLists(file).flatMap(({ id, job, path, steps }) => [
    ...unknownSteps(file, steps, job, path),
    ...(id === undefined ? unknownSteps(file, steps, file.yaml.data.outputs, ["outputs"]) : []),
  ]);

// The jobs and outputs that a job reads in needs.* and are not there.
function wrongNeeds(file, { id, job, path }, outputs) {
  const needs = needsOf(job);
  const before = jobsBefore(id.toLowerCase(), jobs(file));
  return expressions(file, job, path).flatMap(({ text, line, path: at }) => {
    const isCondition = at.length === path.length + 1 && at.at(-1) === "if";
    const known = isCondition ? before : needs;
    return reads(text, "needs").flatMap((read) => {
      if (known.has(read.name)) return missingOutput(read, line, outputs);
      return {
        line,
        message: `This job does not have "${read.name}" in its "needs", so needs.${read.name} is always empty.`,
        fix: outputs.has(read.name) ? `Add ${read.name} to "needs".` : "Use the id of a job of this workflow.",
      };
    });
  });
}

// What a workflow that others call gives them from its jobs.
function wrongSharedOutputs(file, outputs) {
  const shared = file.yaml.data?.on?.workflow_call?.outputs;
  return expressions(file, shared, ["on", "workflow_call", "outputs"]).flatMap(({ text, line }) =>
    reads(text, "jobs").flatMap((read) => {
      if (outputs.has(read.name)) return missingOutput(read, line, outputs);
      return {
        line,
        message: `There is no job "${read.name}" in this workflow, so this output is always empty.`,
        fix: "Use the id of a job of this workflow.",
      };
    }),
  );
}

function check(file, fileAt) {
  const all = jobs(file);
  const outputs = new Map(all.map(({ id, job }) => [id.toLowerCase(), outputsOf(job, fileAt)]));
  const found = [
    ...wrongSteps(file),
    ...all.flatMap((owner) => wrongNeeds(file, owner, outputs)),
    ...wrongSharedOutputs(file, outputs),
  ];
  const unique = new Map(found.map((each) => [`${each.line} ${each.message}`, each]));
  return [...unique.values()].map((each) => ({ file: file.path, ...each }));
}

export default {
  id: "workflow-unknown-output",
  title: "Expression that reads a step or a job that is not there",
  severity: "error",
  files: [...WORKFLOWS, ...ACTIONS],
  run: ({ files, file: fileAt }) => files.flatMap((file) => check(file, fileAt)),
};
