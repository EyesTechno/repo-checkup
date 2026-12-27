import { READMES } from "../src/link-helpers.js";
import { codeBlocks } from "../src/markdown.js";

// A line such as ```js can only start a block, never end one. With spaces before
// it, it is usually part of the code, such as an example inside a comment.
const startOf = (fence) => new RegExp(`^${fence}[\\w+#-]+\\s*$`);

function check(file) {
  const blocks = codeBlocks(file.text).filter(({ nested }) => !nested);
  for (const block of blocks) {
    const inner = block.lines.find(({ text }) => startOf(block.fence).test(text));
    if (inner) {
      return [
        {
          file: file.path,
          line: block.line,
          message:
            `This code block is still open when another one starts at line ${inner.line}, ` +
            "so text and code are mixed up from there.",
          fix:
            `Close it with ${block.fence} before that line. ` +
            `If one has to show the other, start and end the outer one with ${block.fence}${block.fence[0]}.`,
        },
      ];
    }
    const text = block.lines.find(({ text }) => /^#{2,6} \S/.test(text));
    if (block.end === null && text) {
      return [
        {
          file: file.path,
          line: block.line,
          message: "This code block is never closed, so the rest of the page shows as code.",
          fix: `Close it with ${block.fence} on a line of its own.`,
        },
      ];
    }
  }
  return [];
}

export default {
  id: "readme-unclosed-code",
  title: "README code block that is not closed",
  severity: "warning",
  files: READMES,
  run: ({ files }) => files.flatMap(check),
};
