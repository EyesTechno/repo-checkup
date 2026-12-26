import { folderOf, isTest, nameOf } from "../src/path-helpers.js";

const KINDS = [
  { name: /^(\.DS_Store|Thumbs\.db)$/, what: "The system made this file to show the folder", always: true },
  { name: /^desktop\.ini$/, what: "Windows made this file to show the folder" },
  { name: /^\..*\.sw[op]$/, what: "This is a temporary copy made by the Vim editor" },
  // Cargo adds Cargo.toml.orig to every package, so a copy of one has it.
  { name: /(?<!^Cargo\.toml)\.(orig|rej)$/, what: "This file was left by a merge or a patch" },
  { name: /\.py[co]$/, what: "Python made this file, and makes it again when it needs it" },
];

function run({ paths }) {
  const wrong = paths
    .map((path) => ({ path, kind: KINDS.find(({ name }) => name.test(nameOf(path))) }))
    .filter(({ path, kind }) => kind && (kind.always || !isTest(path)));
  const groups = Map.groupBy(wrong, ({ path, kind }) => `${KINDS.indexOf(kind)} ${folderOf(path)}`);

  return [...groups.values()].map((group) => {
    const [{ path, kind }] = group;
    const more = group.length > 1 ? ` There are ${group.length - 1} more in the same folder.` : "";
    return {
      file: path,
      message: `${kind.what}. It is not part of the project.${more}`,
      fix: 'Run "git rm --cached" on it and add its name to .gitignore.',
    };
  });
}

export default {
  id: "file-leftover",
  title: "File left by the system or a tool",
  severity: "warning",
  files: ["**"],
  run,
};
