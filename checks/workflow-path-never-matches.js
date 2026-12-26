import { pathFilters } from "../src/workflow-path-helpers.js";
import { WORKFLOWS } from "../src/workflow.js";

// What the paths of git never have: a slash at the start, two together, or a dot as a folder.
const IMPOSSIBLE = /^!?(\/|\.\.?\/)|\/\/|\/\.\.?\//;

const correct = (pattern) => pattern.replace(/^(!?)(\.?\/)+/, "$1").replace(/\/(\.?\/)+/g, "/");

function check(file) {
  return pathFilters(file)
    .flatMap(({ entries }) => entries)
    .filter(({ pattern }) => IMPOSSIBLE.test(pattern))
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
