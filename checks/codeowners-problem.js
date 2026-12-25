import { patternToRegExp, PLACES, rules } from "../src/codeowners-helpers.js";

const OWNER = /^(?:@[\w-]+(?:\/[\w.-]+)?|[^\s@]+@[^\s@]+\.[^\s@]+)$/;

function problem({ pattern, owners }, i, all, { has, paths }) {
  const wrong = owners.find((owner) => !OWNER.test(owner));
  if (wrong) {
    return {
      message: `"${wrong}" is not a valid owner, so GitHub skips this line.`,
      fix: "Write owners as @name, @organization/team or an email address.",
    };
  }
  const literal = pattern.replace(/^\/|\/$/g, "").replace(/\\(.)/g, "$1");
  if (pattern.startsWith("!") || (/\[.*\]/.test(pattern) && !has(literal))) {
    return {
      message: `CODEOWNERS does not accept ${pattern.startsWith("!") ? '"!"' : '"[ ]"'} in a path, so this line does nothing.`,
      fix: pattern.startsWith("!")
        ? "Write the path without the ! and without owners, below the line it is an exception to."
        : "Write one line for each path, or use *.",
    };
  }
  // The last line that covers a file is the one that counts.
  const later = all.slice(i + 1).find((rule) => rule.pattern === "*" || rule.pattern === "/**");
  if (later && pattern !== "*") {
    return {
      message: `Line ${later.line} covers every file and comes later, so this line has no effect.`,
      fix: `Move the line with ${later.pattern} to the top: the last one that covers a file counts.`,
    };
  }
  const covers = patternToRegExp(pattern);
  if (!has(literal) && !paths.some((path) => covers.test(path))) {
    const similar = paths.some((path) => new RegExp(covers, "is").test(path));
    return {
      message: `No file in the repository matches "${pattern}", so nobody is asked to review.`,
      fix: similar
        ? "Correct the capital letters, which count here."
        : "Correct the path, or remove the line.",
    };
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
    const all = rules(used);
    return [
      ...all.flatMap((rule, i) => {
        const found = problem(rule, i, all, context);
        return found ? [{ file: used.path, line: rule.line, ...found }] : [];
      }),
      ...ignored.map(({ path }) => ({
        file: path,
        line: 1,
        message: `GitHub does not read this file, because there is also ${used.path}.`,
        fix: "Join both in one file and remove the other.",
      })),
    ];
  },
};
