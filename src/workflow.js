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

// The steps of a workflow or a composite action as { step, path }.
export function steps(file) {
  const lists = [
    ...jobs(file).map(({ job, path }) => ({ list: job.steps, path: [...path, "steps"] })),
    { list: file.yaml.data?.runs?.steps, path: ["runs", "steps"] },
  ];
  return lists
    .filter(({ list }) => Array.isArray(list))
    .flatMap(({ list, path }) => list.map((step, i) => ({ step, path: [...path, i] })))
    .filter(({ step }) => isObject(step));
}
