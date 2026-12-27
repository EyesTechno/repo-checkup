import { posix } from "node:path";
import { isObject } from "../src/workflow.js";

// Package managers that always need this file in the folder.
const MANIFESTS = { cargo: "Cargo.toml", composer: "composer.json", gomod: "go.mod", npm: "package.json" };

const FOLDER = 'the "directory" where its files are';

// What an entry lacks, or undefined.
function missing(entry) {
  if (!entry["package-ecosystem"]) return 'a "package-ecosystem", such as npm or github-actions';
  if (!entry.directory && !entry.directories) return FOLDER;
  // A group of several ecosystems has the schedule for all of them.
  if (!entry.schedule?.interval && !entry["multi-ecosystem-group"])
    return 'a "schedule" with an "interval", such as weekly';
}

function folderProblem(entry, folder, has) {
  if (typeof folder !== "string" || /[*?[]/.test(folder)) return;
  const path = posix.join("/", folder).replace(/^\/|\/$/g, "");
  if (path && !has(path)) return `There is no folder "${path}", so Dependabot cannot update anything there.`;
  const manifest =
    Object.hasOwn(MANIFESTS, entry["package-ecosystem"]) && MANIFESTS[entry["package-ecosystem"]];
  if (manifest && !has(posix.join(path, manifest))) {
    const where = path ? `"${path}"` : "the main folder";
    return `There is no ${manifest} in ${where}, so Dependabot cannot update anything there.`;
  }
}

// What is wrong in one of the "updates", which is at `path`, each with the path of its key.
function entryProblems(entry, path, has) {
  const lacks = missing(entry);
  if (lacks) {
    const message = `This entry does not have ${lacks}, so the whole file is not valid.`;
    return [{ path, message, fix: "Add it, or remove the entry." }];
  }
  // Zero turns the entry off, so it does not have to find anything.
  if (entry["open-pull-requests-limit"] === 0) return [];
  // It looks for the files in that branch, which can have others.
  if (entry["target-branch"]) return [];

  const many = Array.isArray(entry.directories);
  const folders = many ? entry.directories : [entry.directory];
  return folders.flatMap((folder, i) => {
    const message = folderProblem(entry, folder, has);
    if (!message) return [];
    const place = many ? [...path, "directories", i] : [...path, "directory"];
    return { path: place, message, fix: "Correct the folder, or remove the entry." };
  });
}

function problems(data, has) {
  const updates = Array.isArray(data.updates) ? data.updates : [];
  const inEntries = updates.flatMap((entry, i) =>
    isObject(entry) ? entryProblems(entry, ["updates", i], has) : [],
  );
  if (data.version === 2) return inEntries;
  const message = 'The Dependabot configuration needs "version: 2", so it is not used.';
  return [{ path: ["version"], message, fix: 'Add "version: 2" at the top.' }, ...inEntries];
}

function check(file, has) {
  const { data, errors, line } = file.yaml;
  if (errors.length) {
    const message = "The Dependabot configuration is not valid YAML.";
    const fix = "Correct the YAML at this line. Until then Dependabot does not use the file.";
    return [{ file: file.path, line: errors[0].line, message, fix }];
  }
  if (!isObject(data)) return [];
  return problems(data, has).map(({ path, message, fix }) => ({ file: file.path, line: line(path), message, fix }));
}

export default {
  id: "dependabot-invalid",
  title: "Dependabot configuration that does not work",
  severity: "error",
  files: [".github/dependabot.{yml,yaml}"],
  run: ({ files, has }) => files.filter((file) => file.readable).flatMap((file) => check(file, has)),
};
