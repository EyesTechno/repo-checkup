import { PACKAGES, packages, textEntries } from "../src/package-helpers.js";
import { isTest, resolveFrom } from "../src/path-helpers.js";

const LISTS = ["dependencies", "devDependencies", "optionalDependencies"];
const LOCKS = ["**/{package-lock.json,npm-shrinkwrap.json,yarn.lock,pnpm-lock.yaml,bun.lock}"];
const LOCAL = /\bhttps?:\/\/(localhost|127\.\d+\.\d+\.\d+|\[::1\]|0\.0\.0\.0)[:/]/;

function manifest({ file, data, folder }) {
  return LISTS.flatMap((list) =>
    textEntries(data[list]).flatMap(([name, value]) => {
      const target = /^(?:file|link|portal):(.*)$/.exec(value)?.[1];
      if (target === undefined) return [];
      const isAbsolute = /^(\/|~|[A-Za-z]:)/.test(target);
      // Inside the repository a build can create the folder.
      if (!isAbsolute && resolveFrom(folder, target) !== null) return [];
      return {
        file: file.path,
        line: file.json.line([list, name]),
        message: `"${name}" comes from a folder that is not in the repository, so nobody else can install it.`,
        fix: "Use a published version or the address of its repository, or add the folder to this one.",
      };
    }),
  );
}

function lockfile(file) {
  if (isTest(file.path)) return [];
  const lines = file.lines.flatMap((text, i) => (LOCAL.test(text) ? [i + 1] : []));
  if (!lines.length) return [];
  const amount = lines.length === 1 ? "A package" : `${lines.length} packages`;
  return {
    file: file.path,
    line: lines[0],
    message: `${amount} of the lockfile would be downloaded from the computer of whoever installs it, where it is not.`,
    fix: 'Set the registry back with "npm config set registry https://registry.npmjs.org/", delete the lockfile and install again.',
  };
}

export default {
  id: "package-local-dependency",
  title: "Dependency that is only on someone's computer",
  severity: "error",
  files: [...PACKAGES, ...LOCKS],
  run({ files }) {
    const isManifest = ({ path }) => /(^|\/)package\.json$/.test(path);
    return [
      ...packages(files.filter(isManifest)).flatMap(manifest),
      ...files.filter((file) => !isManifest(file)).flatMap(lockfile),
    ];
  },
};
