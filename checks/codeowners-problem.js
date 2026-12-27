import { covers, PLACES, rules } from "../src/codeowners-helpers.js";

const NAME = /^@[\w-]+(?:\/[\w.-]+)?$/;
const EMAIL = /^[^\s@]+@[^\s@]+$/;
// With the dot inside EMAIL, a long text could take minutes.
const isOwner = (text) =>
  NAME.test(text) || (EMAIL.test(text) && text.split("@")[1].slice(1, -1).includes("."));

const hasRange = (pattern) => pattern.includes("[") && pattern.lastIndexOf("]") > pattern.indexOf("[");

// A pattern such as src/go.* can be there for files that somebody may add to a folder that exists.
function isForNewFiles(pattern, has) {
  const [, folder, name] = /^\/?(.+)\/([^/]+)$/.exec(pattern) ?? [];
  return name?.includes("*") && has(folder);
}

// `later` is the next rule that covers every file, if there is one.
function problem({ pattern, owners }, later, { has, paths }) {
  const wrong = owners.find((owner) => !isOwner(owner));
  if (wrong) {
    return {
      message: `"${wrong}" is not a valid owner, so GitHub skips this line.`,
      fix: "Write owners as @name, @organization/team or an email address.",
    };
  }
  const literal = pattern.replace(/^\/|\/$/g, "").replace(/\\(.)/g, "$1");
  const isException = pattern.startsWith("!");
  if (isException || (hasRange(pattern) && !has(literal))) {
    return {
      message: `CODEOWNERS does not accept ${isException ? '"!"' : '"[ ]"'} in a path, so this line does nothing.`,
      fix: isException
        ? "Write the path without the ! and without owners, below the line it is an exception to."
        : "Write one line for each path, or use *.",
    };
  }
  // The last line that covers a file is the one that counts.
  if (later && pattern !== "*") {
    return {
      message: `Line ${later.line} covers every file and comes later, so this line has no effect.`,
      fix: `Move the line with ${later.pattern} to the top: the last one that covers a file counts.`,
    };
  }
  if (!has(literal) && !paths.some(covers(pattern))) {
    const inLowerCase = covers(pattern.toLowerCase());
    const similar = paths.some((path) => inLowerCase(path.toLowerCase()));
    const isFile = pattern.endsWith("/") && paths.some(covers(pattern.slice(0, -1)));
    if (!similar && isForNewFiles(pattern, has)) return null;
    let fix = "Correct the path, or remove the line.";
    if (similar) fix = "Correct the capital letters, which count here.";
    else if (isFile) fix = "Remove the / at the end: with it, the path only covers folders, and this is a file.";
    return { message: `No file in the repository matches "${pattern}", so nobody is asked to review.`, fix };
  }
  return null;
}

export default {
  id: "codeowners-problem",
  title: "CODEOWNERS line that has no effect",
  severity: "warning",
  files: PLACES,
  run(context) {
    const [used, ...ignored] = PLACES.map((path) => context.file(path)).filter(Boolean);
    if (!used) return [];
    const found = [];
    let later;
    for (const rule of rules(used).reverse()) {
      const wrong = problem(rule, later, context);
      if (wrong) found.push({ file: used.path, line: rule.line, ...wrong });
      if (rule.pattern === "*" || rule.pattern === "/**") later = rule;
    }
    return [
      ...found,
      ...ignored.map(({ path }) => ({
        file: path,
        line: 1,
        message: `GitHub does not read this file, because there is also ${used.path}.`,
        fix: "Join both in one file and remove the other.",
      })),
    ];
  },
};
