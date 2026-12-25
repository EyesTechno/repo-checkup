import { PACKAGES, packages, textEntries } from "../src/package-helpers.js";
import { resolveFrom } from "../src/path-helpers.js";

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
  textEntries(data.scripts)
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

function check({ file, data, folder }, { has, ignores }) {
  return [...named(data), ...run(data)].flatMap(({ path, target, message }) => {
    const full = resolveFrom(folder, target);
    // Out of the repository, in a dependency, or made by a build.
    if (!full || /(^|\/)node_modules\//.test(full)) return [];
    const typed = full.replace(/js$/, "ts");
    if ([full, `${full}.js`, `${full}/index.js`, typed].some(has)) return [];
    if (BUILT.test(target) || ignores(full)) return [];
    return {
      file: file.path,
      line: file.json.line(path),
      message: message(target),
      fix: "Correct the path, or add the file to git. If a build creates it, add its folder to .gitignore.",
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
