// Helpers for checks about the "paths" and "paths-ignore" of a workflow.
import { matcher } from "./glob.js";
import { isObject } from "./workflow.js";

const FILTERS = ["paths", "paths-ignore"];

// The lists of paths of a workflow, as { event, options, filter, entries }. Each entry
// is { pattern, path }, with the place of the pattern in the file.
export function pathFilters(file) {
  const on = file.yaml.data?.on;
  if (!isObject(on)) return [];
  return Object.entries(on).flatMap(([event, options]) =>
    FILTERS.filter((filter) => Array.isArray(options?.[filter])).map((filter) => {
      const entries = options[filter]
        .map((pattern, i) => ({ pattern, path: ["on", event, filter, i] }))
        .filter(({ pattern }) => typeof pattern === "string");
      return { event, options, filter, entries };
    }),
  );
}

// These have a meaning in the filters of GitHub that they do not have in other patterns.
const SPECIAL = /[?+[\]\\]/;

// If a path matches one of the patterns. True when it is not known.
export const canMatch = (patterns, paths) =>
  patterns.some((pattern) => SPECIAL.test(pattern)) || paths.some(matcher(patterns));
