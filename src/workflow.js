// Helpers for checks about GitHub Actions.

export const WORKFLOWS = [".github/workflows/*.{yml,yaml}"];
export const ACTIONS = ["**/action.{yml,yaml}"];

export const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);

// The events of a workflow, however `on` is written.
export function triggers(file) {
  const on = file.yaml.data?.on;
  if (typeof on === "string") return [on];
  if (Array.isArray(on)) return on.filter((name) => typeof name === "string");
  return isObject(on) ? Object.keys(on) : [];
}

// The jobs of a workflow as { id, job, path }.
export function jobs(file) {
  const all = file.yaml.data?.jobs;
  if (!isObject(all)) return [];
  return Object.entries(all)
    .filter(([, job]) => isObject(job))
    .map(([id, job]) => ({ id, job, path: ["jobs", id] }));
}

// If a job or a step is turned off with "if: false", so it cannot fail.
export const isOff = (value) => /^\s*(?:\$\{\{\s*false\s*\}\}|false)\s*$/.test(value.if);

// The steps of each job, or of a composite action, as { id, job, path, steps }.
// Each step is { step, path }. The ones inside "parallel" are in the same list.
export function stepLists(file) {
  const runs = file.yaml.data?.runs;
  return [...jobs(file), { job: isObject(runs) ? runs : {}, path: ["runs"] }]
    .filter(({ job }) => Array.isArray(job.steps))
    .map((owner) => ({ ...owner, steps: flatten(owner.job.steps, [...owner.path, "steps"]) }));
}

const flatten = (list, path) =>
  list.flatMap((step, i) => {
    if (!isObject(step)) return [];
    const own = [...path, i];
    return Array.isArray(step.parallel)
      ? flatten(step.parallel, [...own, "parallel"])
      : [{ step, path: own }];
  });

// All the steps of a workflow or a composite action as { step, path }.
export const steps = (file) => stepLists(file).flatMap((owner) => owner.steps);
