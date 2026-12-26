import { isObject, WORKFLOWS } from "../src/workflow.js";

const FILTERS = ["paths", "paths-ignore"];

// What the paths of git never have: a slash at the start, two together, or a dot as a folder.
const IMPOSSIBLE = /^!?(\/|\.\.?\/)|\/\/|\/\.\.?\//;

const correct = (pattern) => pattern.replace(/^(!?)(\.?\/)+/, "$1").replace(/\/(\.?\/)+/g, "/");

function check(file) {
  const on = file.yaml.data?.on;
  if (!isObject(on)) return [];
  return Object.entries(on)
    .flatMap(([event, options]) =>
      FILTERS.map((filter) => ({ list: options?.[filter], path: ["on", event, filter] })),
    )
    .flatMap(({ list, path }) =>
      Array.isArray(list) ? list.map((pattern, i) => ({ pattern, path: [...path, i] })) : [],
    )
    .filter(({ pattern }) => typeof pattern === "string" && IMPOSSIBLE.test(pattern))
    .map(({ pattern, path }) => ({
      file: file.path,
      line: file.yaml.line(path),
      message: `"${pattern}" never matches a file, because GitHub compares it with paths such as "docs/index.md".`,
      fix: pattern.includes("..")
        ? 'Write the path from the top of the repository, without "..".'
        : `Write it as "${correct(pattern)}".`,
    }));
}

export default {
  id: "workflow-path-never-matches",
  title: "Path filter that can never match",
  severity: "error",
  files: WORKFLOWS,
  run: ({ files }) => files.flatMap(check),
};
