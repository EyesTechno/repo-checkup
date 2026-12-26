import { isTest } from "../src/path-helpers.js";

const ID = "unused-ignore";
const GUIDES = /\.(md|mdx|markdown|rst|txt)$/i;
const FIXES = { unknown: "Correct the name, or remove the comment.", unused: "Remove the comment." };

// Guides show the comment as an example, in a block of code.
function isExample({ file, line }, { file: find }) {
  if (!GUIDES.test(file)) return false;
  const lines = find(file).lines.slice(0, line);
  const fences = lines.filter((text) => /^[\s>]*(```|~~~)/.test(text)).length;
  return fences % 2 === 1 || !lines.at(-1).includes("<!--");
}

export default {
  id: ID,
  title: "Ignore comment that does nothing",
  severity: "note",
  files: ["**"],
  // The comments are known once the other checks have run.
  last: true,
  run: (context) =>
    context.ignoreComments
      .filter(({ id, file, state }) => FIXES[state] && id !== ID && !isTest(file))
      .filter((comment) => !isExample(comment, context))
      .map(({ file, line, id, state }) => ({
        file,
        line,
        message:
          state === "unknown"
            ? `This comment ignores "${id}", but there is no check with that name.`
            : `This comment ignores "${id}", which finds nothing here any more.`,
        fix: FIXES[state],
      })),
};
