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
    return `There is no ${manifest} in ${path ? `"${path}"` : "the main folder"}, so Dependabot cannot update anything there.`;
  }
}

function check(file, has) {
  const { data, errors, line } = file.yaml;
  const at = (path, message, fix) => ({ file: file.path, line: line(path), message, fix });
  if (errors.length) {
    const fix = "Correct the YAML at this line. Until then Dependabot does not use the file.";
    return [
      {
        file: file.path,
        line: errors[0].line,
        message: "The Dependabot configuration is not valid YAML.",
        fix,
      },
    ];
  }
  if (!isObject(data)) return [];

  const found = [];
  if (data.version !== 2) {
    found.push(
      at(
        ["version"],
        'The Dependabot configuration needs "version: 2", so it is not used.',
        'Add "version: 2" at the top.',
      ),
    );
  }
  const entries = Array.isArray(data.updates) ? data.updates : [];
  entries.forEach((entry, i) => {
    if (!isObject(entry)) return;
    const path = ["updates", i];
    const lacks = missing(entry);
    if (lacks)
      return found.push(
        at(
          path,
          `This entry does not have ${lacks}, so the whole file is not valid.`,
          "Add it, or remove the entry.",
        ),
      );

    // Zero turns the entry off, so it does not have to find anything.
    if (entry["open-pull-requests-limit"] === 0) return;
    // It looks for the files in that branch, which can have others.
    if (entry["target-branch"]) return;
    const many = Array.isArray(entry.directories);
    (many ? entry.directories : [entry.directory]).forEach((folder, j) => {
      const message = folderProblem(entry, folder, has);
      const place = many ? [...path, "directories", j] : [...path, "directory"];
      if (message) found.push(at(place, message, "Correct the folder, or remove the entry."));
    });
  });
  return found;
}

export default {
  id: "dependabot-invalid",
  title: "Dependabot configuration that does not work",
  severity: "error",
  files: [".github/dependabot.{yml,yaml}"],
  run: ({ files, has }) => files.filter((file) => file.readable).flatMap((file) => check(file, has)),
};
