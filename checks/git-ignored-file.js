import { isTest, nameOf } from "../src/path-helpers.js";

// Files that are there to keep an ignored folder in git.
const KEEPERS = /^(\.gitkeep|\.keep|\.gitignore|\.npmignore)$/;
// Often ignored as a whole, with a few files added by hand on purpose.
const ON_PURPOSE = /(^|\/)(\.vscode|\.idea|node_modules)\//;
// The model of a file that everybody writes for themselves, such as .env.example.
const MODELS = /[._-](example|sample|template|dist)(\.\w+)?$/i;
// A rule such as /* excludes everything, to choose by hand what goes into git.
const EVERYTHING = /^[/*]+$/;

const isDeliberate = (path) =>
  KEEPERS.test(nameOf(path)) || ON_PURPOSE.test(path) || MODELS.test(path) || isTest(path);

function describe(group, rule) {
  const [first] = group;
  const many = group.length > 1;
  const files = many
    ? `${group.length} files that are in git, such as "${first}"`
    : `"${first}", which is in git`;
  const [they, them] = many ? ["they", "them"] : ["it", "it"];
  return {
    file: rule?.file ?? first,
    line: rule?.line,
    message: `${rule ? `The rule "${rule.pattern}"` : "A .gitignore"} excludes ${files}.`,
    fix: `If ${they} should be in git, make the rule narrower or add an exception that starts with "!". If not, run "git rm --cached" on ${them}.`,
  };
}

function run({ ignored, ignoreRules }) {
  const wrong = ignored.filter((path) => !isDeliberate(path));
  const rules = ignoreRules(wrong);
  const groups = Map.groupBy(wrong, (path) => {
    const rule = rules.get(path);
    return rule && `${rule.file}:${rule.line}`;
  });
  return [...groups.values()]
    .map((group) => ({ group, rule: rules.get(group[0]) }))
    .filter(({ rule }) => !EVERYTHING.test(rule?.pattern ?? ""))
    .map(({ group, rule }) => describe(group, rule));
}

export default {
  id: "git-ignored-file",
  title: "Tracked file that .gitignore excludes",
  severity: "note",
  files: ["**"],
  run,
};
