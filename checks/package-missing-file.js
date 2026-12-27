import { PACKAGES, packages, scriptsOf, textEntries } from "../src/package-helpers.js";
import { missingFolder, resolveFrom } from "../src/path-helpers.js";
import { isObject } from "../src/workflow.js";

// Only scripts that run in the folder of the package.
const MOVES = /(^|[\s;&|"'(])(cd|pushd|docker|ssh)\s/;
const NODE = /(?:^|[\s;&|"'(])node\s+((?:--?[\w-]+(?:=\S+)?\s+)*)([\w./@-]+\.[cm]?js)(?=$|[\s;&|"')])/g;
// Options whose value is the next word, so the path could belong to them.
const TAKES_VALUE = /(^|\s)(-r|--require|--import|--loader|--experimental-loader|-C|--conditions|-e|--eval|-p)\s/;

// Folders that a build usually creates.
const BUILT = /^(\.\/)?(dist|build|out|output|compiled|cjs|esm?|target|\.[\w-]+)\//;

function named(data) {
  const bins =
    typeof data.bin === "string"
      ? [{ path: ["bin"], target: data.bin }]
      : textEntries(data.bin).map(([name, target]) => ({ path: ["bin", name], target }));
  return bins.map((bin) => ({
    ...bin,
    message: (target) => `The command leads to "${target}", which is not in the repository.`,
  }));
}

const run = (data) =>
  scriptsOf(data)
    .filter(([, script]) => !MOVES.test(script))
    .flatMap(([name, script]) =>
      [...script.matchAll(NODE)]
        .filter(([, options]) => !TAKES_VALUE.test(options))
        .map(([, , target]) => ({
          path: ["scripts", name],
          target,
          message: () => `The script "${name}" runs "${target}", which is not in the repository.`,
        })),
    );

// Every path in "exports", also inside its conditions.
const exported = (value) =>
  typeof value === "string" ? [value] : isObject(value) ? Object.values(value).flatMap(exported) : [];

// If a file is not there and nothing says that a build makes it.
function isMissing(target, folder, { has, ignores }) {
  const full = resolveFrom(folder, target);
  // Out of the repository or in a dependency.
  if (!full || /(^|\/)node_modules\//.test(full)) return false;
  const typed = full.replace(/js$/, "ts");
  if ([full, `${full}.js`, `${full}/index.js`, typed].some(has)) return false;
  return !BUILT.test(target) && !ignores(full);
}

// Some projects build the package in another folder, and copy package.json there. Then
// "exports" names files that are not next to it either.
const isBuiltElsewhere = ({ data, folder }, context) =>
  exported(data.exports).some((target) => !target.includes("*") && isMissing(target, folder, context));

function check(item, context) {
  const { file, data, folder } = item;
  const bins = isBuiltElsewhere(item, context) ? [] : named(data);
  return [...bins, ...run(data)].flatMap(({ path, target, message }) => {
    if (!isMissing(target, folder, context)) return [];
    return {
      file: file.path,
      line: file.json.line(path),
      message: message(target),
      fix: "Correct the path, or add the file to git. If a build creates it, add its folder to .gitignore.",
      cause: missingFolder(resolveFrom(folder, target), context.has),
    };
  });
}

export default {
  id: "package-missing-file",
  title: "Package that names a file that does not exist",
  severity: "error",
  files: PACKAGES,
  run: (context) => packages(context.files).flatMap((item) => check(item, context)),
};
