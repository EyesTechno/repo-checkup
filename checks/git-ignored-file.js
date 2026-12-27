import { isTest, nameOf } from "../src/path-helpers.js";

// Files that are there to keep an ignored folder in git.
const KEEPERS = /^(\.gitkeep|\.keep|\.gitignore|\.npmignore)$/;
// Often ignored as a whole, with a few files added by hand on purpose.
const ON_PURPOSE = /(^|\/)(\.vscode|\.idea|node_modules)\//;

const isDeliberate = (path) => KEEPERS.test(nameOf(path)) || ON_PURPOSE.test(path) || isTest(path);

// If a rule has the whole name of the file, as "config/local.yml", because somebody wants that one
// out of git. With a wide rule, such as "*.png" or "lib/", people add some files on purpose.
const isAbout = ({ pattern }, path) => nameOf(pattern) === nameOf(path);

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
    fix:
      `If ${they} should be in git, remove the rule, or add an exception that starts with "!". ` +
      `If not, run "git rm --cached" on ${them}.`,
  };
}

function run({ ignored, ignoreRules }) {
  const candidates = ignored.filter((path) => !isDeliberate(path));
  const rules = ignoreRules(candidates);
  const wrong = candidates.filter((path) => !rules.has(path) || isAbout(rules.get(path), path));
  const groups = Map.groupBy(wrong, (path) => {
    const rule = rules.get(path);
    return rule && `${rule.file}:${rule.line}`;
  });
  return [...groups.values()].map((group) => describe(group, rules.get(group[0])));
}

export default {
  id: "git-ignored-file",
  title: "Tracked file that .gitignore excludes",
  severity: "note",
  files: ["**"],
  run,
};
