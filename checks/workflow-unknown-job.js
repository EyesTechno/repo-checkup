import { jobs, WORKFLOWS } from "../src/workflow.js";

// The jobs that a job needs, as { need, path }.
function needs({ job, path }) {
  const list = Array.isArray(job.needs) ? job.needs : [job.needs];
  return list
    .map((need, i) => ({ need, path: [...path, "needs", ...(Array.isArray(job.needs) ? [i] : [])] }))
    .filter(({ need }) => typeof need === "string");
}

// The ids from a job back to itself, or undefined.
function cycle(start, graph) {
  const seen = new Set();
  const visit = (id, trail) => {
    for (const next of graph.get(id) ?? []) {
      if (next === start) return [...trail, next];
      if (seen.has(next)) continue;
      seen.add(next);
      const found = visit(next, [...trail, next]);
      if (found) return found;
    }
  };
  return visit(start, [start]);
}

function check(file) {
  const all = jobs(file);
  const ids = new Map(all.map(({ id }) => [id.toLowerCase(), id]));
  const graph = new Map(all.map((job) => [job.id, needs(job).map(({ need }) => ids.get(need.toLowerCase()))]));

  const unknown = all
    .flatMap(needs)
    .filter(({ need }) => !ids.has(need.toLowerCase()))
    .map(({ need, path }) => ({
      file: file.path,
      line: file.yaml.line(path),
      message: `There is no job with the id "${need}", so GitHub rejects the whole workflow.`,
      fix: `Use the id of a job, not its "name". The ids here are: ${[...ids.values()].join(", ")}.`,
    }));

  const reported = new Set();
  const cycles = all.flatMap(({ id, path }) => {
    const trail = reported.has(id) ? undefined : cycle(id, graph);
    if (!trail) return [];
    for (const step of trail) reported.add(step);
    return {
      file: file.path,
      line: file.yaml.line([...path, "needs"]),
      message: `A job waits for itself, so GitHub rejects the whole workflow: ${trail.join(" needs ")}.`,
      fix: 'Remove one of these "needs".',
    };
  });
  return [...unknown, ...cycles];
}

export default {
  id: "workflow-unknown-job",
  title: "Job that needs one that does not exist, or itself",
  severity: "error",
  files: WORKFLOWS,
  run: ({ files }) => files.flatMap(check),
};
