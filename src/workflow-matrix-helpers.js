import { isObject } from "./workflow.js";

// The values that ${{ matrix.<name> }} can take in a job, as { value, path }.
// The name can have dots. Values made with an expression are not known.
export function matrixValues({ job, path }, name) {
  const matrix = isObject(job.strategy) ? job.strategy.matrix : null;
  if (!isObject(matrix)) return [];
  const base = [...path, "strategy", "matrix"];
  const [first, ...rest] = name.split(".");
  const list = (value, at) =>
    Array.isArray(value) ? value.map((item, i) => ({ value: item, path: [...at, i] })) : [];

  const included = list(matrix.include, [...base, "include"])
    .filter(({ value }) => isObject(value) && Object.hasOwn(value, first))
    .map(({ value, path }) => ({ value: value[first], path: [...path, first] }));

  return [...list(matrix[first], [...base, first]), ...included].flatMap(({ value, path }) => {
    for (const key of rest) {
      if (!isObject(value) || !Object.hasOwn(value, key)) return [];
      value = value[key];
      path = [...path, key];
    }
    return [{ value, path }];
  });
}

// The name in a text that is just ${{ matrix.<name> }}.
export const matrixName = (text) =>
  /^\s*\$\{\{\s*matrix\.([\w-]+(?:\.[\w-]+)*)\s*\}\}\s*$/.exec(String(text))?.[1];
