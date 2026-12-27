import {
  commands,
  inFolder,
  isForOthers,
  parents,
  stepsWithOwnFiles,
} from "../src/workflow-files-helpers.js";
import { parseUses } from "../src/workflow-uses-helpers.js";
import { stepLists, WORKFLOWS } from "../src/workflow.js";

const NPM = ["package-lock.json", "npm-shrinkwrap.json"];
// What setup-node looks for at the top of the repository.
const CACHES = { npm: [...NPM, "yarn.lock"], yarn: ["yarn.lock"], pnpm: ["pnpm-lock.yaml"] };

// Steps that can create a lockfile, or bring files from another place.
const CREATES = [
  /lock|shrinkwrap/,
  /\bnpm (i|install|init|create)\b/,
  /\b(yarn|pnpm)( install)?\s*$/m,
  /\bgit (clone|checkout|switch|pull|fetch|restore)\b/,
  /\btar\b|unzip/,
];
const creates = ({ step }) =>
  CREATES.some((command) => command.test(step.run ?? "")) ||
  /download-artifact|\/cache\b|^[.$]\//.test(step.uses ?? "");

function npmCi(file, owner, item, has) {
  return commands(file, owner, item).flatMap(({ text, line, folder }) => {
    if (folder === undefined || !/^(\w+=\S+\s+)*npm (ci|clean-install)\b/.test(text)) return [];
    if (/\s(--prefix|-C|--global|-g)\b/.test(text)) return [];
    const folders = parents(folder);
    if (!has(inFolder(folder, "package.json"))) return [];
    if (folders.some((parent) => NPM.some((name) => has(inFolder(parent, name))))) return [];
    const where = folder ? `"${folder}"` : "the repository";
    return {
      line,
      message: `"npm ci" needs a package-lock.json, and there is none in ${where}, so it fails.`,
      fix: 'Run "npm install" and add package-lock.json to git, or use "npm install" here.',
    };
  });
}

function nodeCache(file, { step, path }, { has, paths }) {
  if (parseUses(step.uses)?.name !== "actions/setup-node") return [];
  const names = CACHES[step.with?.cache];
  if (!names || step.with["cache-dependency-path"] || names.some(has)) return [];
  const other = paths.find(
    (name) => names.includes(name.split("/").at(-1)) && !name.includes("node_modules/"),
  );
  return {
    line: file.yaml.line([...path, "with", "cache"]),
    message:
      `setup-node needs ${names.join(" or ")} at the top of the repository for its cache, ` +
      "and there is none, so it fails.",
    fix: other
      ? `Add "cache-dependency-path: ${other}", or remove "cache".`
      : 'Add the lockfile to git, or remove "cache".',
  };
}

function check(file, context) {
  return stepLists(file)
    .filter(({ id }) => id !== undefined)
    .flatMap((owner) => {
      const own = stepsWithOwnFiles(owner.steps);
      const until = own.findIndex(creates);
      return (until < 0 ? own : own.slice(0, until + 1)).flatMap((item) => [
        ...npmCi(file, owner, item, context.has),
        ...[nodeCache(file, item, context)].flat(),
      ]);
    })
    .map((finding) => ({ file: file.path, ...finding }));
}

export default {
  id: "workflow-missing-lockfile",
  title: "Install or cache that needs a lockfile that is not there",
  severity: "error",
  files: WORKFLOWS,
  run: (context) =>
    context.files.filter((file) => !isForOthers(file, context.files)).flatMap((file) => check(file, context)),
};
