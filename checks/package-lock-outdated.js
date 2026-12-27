import { satisfies, textEntries } from "../src/package-helpers.js";
import { folderOf, isTest, nameOf } from "../src/path-helpers.js";
import { isObject } from "../src/workflow.js";

// If a package is in several, npm uses the range of the last one here.
const LISTS = ["dependencies", "optionalDependencies", "devDependencies"];

const join = (...parts) => parts.filter(Boolean).join("/");

function parse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

// What npm would load for a dependency of the package in `from`.
function installed(locked, from, name) {
  for (let folder = from; ; folder = folderOf(folder)) {
    const entry = locked[join(folder, "node_modules", name)];
    if (entry || !folder) return entry;
  }
}

function problem(locked, from, name, range, hasOverrides) {
  const entry = installed(locked, from, name);
  if (!isObject(entry)) return `"${name}" is not in the lockfile`;
  if (entry.link || hasOverrides || typeof entry.version !== "string") return null;
  return satisfies(entry.version, range) === false
    ? `"${name}" is ${entry.version} in the lockfile, but package.json asks for ${range}`
    : null;
}

function check(lock, { file }) {
  const folder = folderOf(lock.path);
  if (isTest(lock.path)) return [];
  if (lock.path.endsWith("package-lock.json") && file(join(folder, "npm-shrinkwrap.json"))) return [];
  const locked = parse(lock.text)?.packages;
  if (!isObject(locked)) return [];
  const hasOverrides = Boolean(file(join(folder, "package.json"))?.json.data?.overrides);

  // The main package and its workspaces.
  return Object.keys(locked)
    .filter((from) => !/(^|\/)(node_modules|\.\.)(\/|$)/.test(from))
    .flatMap((from) => {
      const manifest = file(join(folder, from, "package.json"));
      const data = manifest?.json.data;
      if (!isObject(data)) return [];
      const wanted = new Map(
        LISTS.flatMap((list) => textEntries(data[list]).map(([name, range]) => [name, { list, range }])),
      );
      const wrong = [...wanted]
        .map(([name, { list, range }]) => ({
          path: [list, name],
          text: problem(locked, from, name, range, hasOverrides),
        }))
        .filter(({ text }) => text);
      if (!wrong.length) return [];
      const more = wrong.length > 1 ? `, and ${wrong.length - 1} more do not match` : "";
      const install = folder ? `"npm install" in "${folder}"` : '"npm install"';
      return {
        file: manifest.path,
        line: manifest.json.line(wrong[0].path),
        message: `${wrong[0].text}${more}. "npm ci" stops with an error.`,
        fix: `Run ${install} and add the new ${nameOf(lock.path)} to git.`,
      };
    });
}

export default {
  id: "package-lock-outdated",
  title: "Lockfile that does not match package.json",
  severity: "error",
  files: ["**/{package-lock,npm-shrinkwrap}.json"],
  run: (context) => context.files.flatMap((lock) => check(lock, context)),
};
