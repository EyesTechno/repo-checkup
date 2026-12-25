import { folderOf, isTest, nameOf } from "../src/path-helpers.js";

// Files that are there to keep an ignored folder in git.
const KEEPERS = /^(\.gitkeep|\.keep|\.gitignore|\.npmignore)$/;
// Often ignored as a whole, with a few files added by hand on purpose.
const ON_PURPOSE = /(^|\/)(\.vscode|\.idea|node_modules)\//;

function run({ ignored }) {
  const wrong = ignored.filter(
    (path) => !KEEPERS.test(nameOf(path)) && !ON_PURPOSE.test(path) && !isTest(path),
  );
  return [...Map.groupBy(wrong, folderOf).values()].map((group) => ({
    file: group[0],
    message:
      group.length === 1
        ? "A .gitignore excludes this file, but it is tracked."
        : `A .gitignore excludes this file and ${group.length - 1} more in the same folder, but they are tracked.`,
    fix: 'If it should not be in git, run "git rm --cached" on it. If it should, add an exception that starts with "!" to the .gitignore.',
  }));
}

export default {
  id: "git-ignored-file",
  title: "Tracked file that .gitignore excludes",
  severity: "note",
  files: ["**"],
  run,
};
