import { withoutCode } from "../src/markdown.js";
import { isTest } from "../src/path-helpers.js";

const MARKDOWN = /\.(md|mdx|markdown)$/i;
const ASCIIDOC = /\.(adoc|asciidoc|asc)$/i;

// The text of an AsciiDoc file with its blocks of code empty. A block goes from a line
// such as ---- to the next equal one. The same line right below a text makes it a title.
function withoutListings(text) {
  let open = null;
  let before = "";
  return text
    .split(/\r?\n/)
    .map((line) => {
      const mark = /^(-{4,}|\.{4,}|`{3,})(?=[\w,]*\s*$)/.exec(line)?.[1];
      const starts = !open && mark && /^\s*$|^\+\s*$|^\[.*\]\s*$|^\.[^\s.]/.test(before);
      const ends = open && line.trimEnd() === open;
      const shown = open && !ends ? "" : line;
      if (starts) open = mark;
      else if (ends) open = null;
      before = line;
      return shown;
    })
    .join("\n");
}

// Guides about git show conflicts in blocks of code.
function withoutExamples({ path, text }) {
  if (MARKDOWN.test(path)) return withoutCode(text);
  return ASCIIDOC.test(path) ? withoutListings(text) : text;
}

// Programs can have a guide about git inside a text. There the conflict is between a line with ``` or
// \`\`\`diff and another that closes it. A real conflict can start right below a block, but not end at one.
const OPENS_EXAMPLE = /(?:\\?`){3}[\w-]*\s*$/;
const CLOSES_EXAMPLE = /^\s*(?:\\?`){3}/;

// The lines where a conflict starts: its three markers have to come in order.
function conflicts(text) {
  const found = [];
  let start = 0;
  let middle = false;
  text.split(/\r?\n/).forEach((line, i, all) => {
    if (/^<{7} \S/.test(line)) {
      start = i + 1;
      middle = false;
    } else if (start && line === "=======") {
      middle = true;
    } else if (start && middle && /^>{7} \S/.test(line)) {
      const isExample = OPENS_EXAMPLE.test(all[start - 2]) && CLOSES_EXAMPLE.test(all[i + 1]);
      if (!isExample) found.push(start);
      start = 0;
    }
  });
  return found;
}

function check(file) {
  const { path, text } = file;
  if (!text.includes("<<<<<<< ")) return [];
  const found = conflicts(withoutExamples(file));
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
