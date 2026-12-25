import { withoutCode } from "../src/markdown.js";
import { isTest } from "../src/path-helpers.js";

const MARKDOWN = /\.(md|mdx|markdown)$/i;

// The lines where a conflict starts: its three markers have to come in order.
function conflicts(text) {
  const found = [];
  let start = 0;
  let middle = false;
  text.split(/\r?\n/).forEach((line, i) => {
    if (/^<{7} \S/.test(line)) {
      start = i + 1;
      middle = false;
    } else if (start && line === "=======") {
      middle = true;
    } else if (start && middle && /^>{7} \S/.test(line)) {
      found.push(start);
      start = 0;
    }
  });
  return found;
}

function check({ path, text }) {
  if (!text.includes("<<<<<<< ")) return [];
  // Guides about git show conflicts in code blocks.
  const found = conflicts(MARKDOWN.test(path) ? withoutCode(text) : text);
  if (!found.length) return [];
  return {
    file: path,
    line: found[0],
    message:
      found.length === 1
        ? "A merge conflict starts here and was committed without being resolved."
        : `The file has ${found.length} merge conflicts that were committed without being resolved.`,
    fix: "Keep the right version of each part and delete the lines with <<<<<<<, ======= and >>>>>>>.",
  };
}

export default {
  id: "git-conflict-markers",
  title: "Merge conflict that was committed",
  severity: "error",
  files: ["**"],
  run: ({ files }) => files.filter(({ path }) => !isTest(path)).flatMap(check),
};
