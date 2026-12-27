import { canMatch, pathFilters } from "../src/workflow-path-helpers.js";
import { WORKFLOWS } from "../src/workflow.js";

const WILDCARD = /[*?+[\]\\]/;
// Another check explains the ones that start with ./ or /.
const NOT_FROM_TOP = /^\.{0,2}\//;

// The part of a pattern before the first folder or name with a wildcard: src/lib for src/lib/**/*.js.
function fixedPart(pattern) {
  const parts = pattern.split("/");
  const first = parts.findIndex((part) => WILDCARD.test(part));
  return (first < 0 ? parts : parts.slice(0, first)).join("/");
}

const isFolder = (path, paths) => !paths.includes(path) && paths.some((other) => other.startsWith(`${path}/`));

// Without files, these leave out nothing, so the workflow starts when it should.
const leavesOut = (pattern, filter) => filter === "paths-ignore" || pattern.startsWith("!");

function problem(pattern, filter, { has, paths }) {
  const wanted = pattern.replace(/^!/, "");
  const fixed = fixedPart(wanted);
  if (!fixed || NOT_FROM_TOP.test(wanted)) return;
  if (!has(fixed)) {
    if (leavesOut(pattern, filter)) return;
    return {
      message: `"${pattern}" matches nothing, because there is no "${fixed}" in the repository.`,
      fix: "If it has another name now, correct it. If not, remove the line.",
    };
  }
  if (fixed === wanted && isFolder(fixed, paths)) {
    return {
      severity: "warning",
      message: `"${pattern}" is a folder, and the filter compares it with whole paths of files, so it matches none.`,
      fix: `Write it as "${pattern}/**".`,
    };
  }
}

// If no file of the repository can start the event.
function neverStarts({ options, filter, entries }, paths) {
  // GitHub does not look at the paths when somebody pushes a tag.
  if (filter !== "paths" || options.tags) return false;
  const wanted = entries.map(({ pattern }) => pattern).filter((pattern) => !pattern.startsWith("!"));
  return wanted.length > 0 && !canMatch(wanted, paths);
}

function check(file, context) {
  return pathFilters(file).flatMap((filter) => {
    const found = filter.entries.flatMap(({ pattern, path }) => {
      const wrong = problem(pattern, filter.filter, context);
      // The same pattern is often in several events and workflows.
      return wrong ? { file: file.path, line: file.yaml.line(path), cause: pattern, ...wrong } : [];
    });
    if (!found.length || !neverStarts(filter, context.paths)) return found;
    const [first] = found;
    const effect = `No other path here matches, so "${filter.event}" never starts this workflow.`;
    return [{ ...first, severity: "error", message: `${first.message} ${effect}` }];
  });
}

export default {
  id: "workflow-path-without-files",
  title: "Path filter that matches no file",
  severity: "note",
  files: WORKFLOWS,
  run: (context) => context.files.flatMap((file) => check(file, context)),
};
