import { folderOf, isPersonal, isTest, resolveFrom } from "../src/path-helpers.js";

// The lines of a "replace" that lead to a folder, as { target, line }.
function folders(lines) {
  let inBlock = false;
  return lines.flatMap((raw, i) => {
    const text = raw.replace(/\/\/.*$/, "").trim();
    if (/^replace\s*\($/.test(text)) inBlock = true;
    else if (text === ")") inBlock = false;
    if (!inBlock && !/^replace\s/.test(text)) return [];
    const target = /=>\s*"?(\.{1,2}(?:\/[^\s"]*)?|\/[^\s"]*|[A-Za-z]:[\\/][^\s"]*)"?$/.exec(text)?.[1];
    return target ? [{ target, line: i + 1 }] : [];
  });
}

// The files that say how a project is built, such as Dockerfile, build.sh or a workflow.
const BUILDS = /(^|\/)((docker|container)file[^/]*|makefile|[^/]+\.(dockerfile|sh|mk|ya?ml))$/i;

// If one of those files names the folder, as in "docker run -v ./tool:/tool". Then it is there during the build.
const isInContainer = (target, { paths, file }) =>
  paths
    .filter((path) => BUILDS.test(path))
    .some((path) => file(path)?.text?.split(/[\s"'=:,]+/).includes(target));

// If a folder is not in the repository, nor in the container where it is built.
function isMissing(target, from, context) {
  const { has, ignores } = context;
  if (!target.startsWith(".")) return isPersonal(target) || !isInContainer(target, context);
  const full = resolveFrom(folderOf(from), target);
  return full === null || !(full === "" || has(full) || ignores(full));
}

function check({ path, lines }, context) {
  if (isTest(path)) return [];
  const wrong = folders(lines).filter(({ target }) => isMissing(target, path, context));
  if (!wrong.length) return [];
  const what =
    wrong.length === 1
      ? "This module is replaced by a folder that is"
      : `This module and ${wrong.length - 1} more are replaced by folders that are`;
  return {
    file: path,
    line: wrong[0].line,
    message: `${what} not in the repository, so the project does not build for anybody else.`,
    fix:
      "Remove the line and ask for a published version. " +
      'To work with both at once, use a "go.work" file that is not in git.',
  };
}

export default {
  id: "go-local-replace",
  title: "Go module replaced by a folder that is not there",
  severity: "error",
  files: ["**/go.mod"],
  run: (context) => context.files.flatMap((file) => check(file, context)),
};
