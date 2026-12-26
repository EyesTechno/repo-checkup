import { matrixValues } from "../src/workflow-matrix-helpers.js";
import { ACTIONS, isObject, jobs, steps, WORKFLOWS } from "../src/workflow.js";

const VERSION = /version|python|node|ruby|php|java|dotnet|(^|[-_])(go|py)($|[-_])/i;

// The matrix values whose name says that they are versions.
function matrixVersions(owner) {
  const matrix = owner.job.strategy?.matrix;
  if (!isObject(matrix)) return [];
  const included = Array.isArray(matrix.include) ? matrix.include.filter(isObject).flatMap(Object.keys) : [];
  const names = new Set([...Object.keys(matrix), ...included].filter((name) => VERSION.test(name)));
  return [...names].flatMap((name) =>
    matrixValues(owner, name).map((item) => ({ ...item, ruby: /ruby/i.test(name) })),
  );
}

// The versions in the "with" and the "env" of a workflow, a job or a step.
const namedVersions = (owner, path) =>
  ["with", "env"].flatMap((key) =>
    Object.entries(isObject(owner?.[key]) ? owner[key] : {})
      .filter(([name]) => /(^|[-_])version$/i.test(name))
      .map(([name, value]) => ({ value, path: [...path, key, name], ruby: /ruby/i.test(name) })),
  );

function check(file) {
  return [
    ...namedVersions(file.yaml.data, []),
    ...jobs(file).flatMap((owner) => [...matrixVersions(owner), ...namedVersions(owner.job, owner.path)]),
    ...steps(file).flatMap(({ step, path }) => namedVersions(step, path)),
  ]
    .filter(({ value }) => typeof value === "number")
    .flatMap(({ value, path, ruby }) => {
      const [{ match, line } = {}] = file.yaml.matches(path, /^\d+\.\d+$/g);
      // 20.0 becomes 20, which most tools read as the same. In Ruby it is the newest 3.
      if (!match || !match[0].endsWith("0") || (Number.isInteger(value) && !ruby)) return [];
      return {
        file: file.path,
        line,
        message: `YAML reads ${match[0]} as a number, so the version that is used is ${value}.`,
        fix: `Put it in quotes: "${match[0]}".`,
      };
    });
}

export default {
  id: "workflow-rounded-version",
  title: "Version without quotes that loses its last zero",
  severity: "error",
  files: [...WORKFLOWS, ...ACTIONS],
  run: ({ files }) => files.flatMap(check),
};
