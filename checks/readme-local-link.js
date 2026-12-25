import { READMES } from "../src/link-helpers.js";
import { links } from "../src/markdown.js";

const COMPUTER = /^(?:file:|[a-z]:[\\/])/i;
// A link to localhost can be an instruction, but a picture cannot load from it.
const PICTURE =
  /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?\/[^?#]*\.(?:png|jpe?g|gif|svg|webp)(?:[?#]|$)/i;

export default {
  id: "readme-local-link",
  title: "README link that only works on one computer",
  severity: "error",
  files: READMES,
  run: ({ files }) =>
    files.flatMap((file) =>
      links(file.text)
        .filter(({ target }) => COMPUTER.test(target) || PICTURE.test(target))
        .map(({ line }) => ({
          file: file.path,
          line,
          message: "This link leads to a place on the computer of who wrote it, so it works for nobody else.",
          fix: "Add the file to the repository and use its path from the README, such as docs/screenshot.png.",
        })),
    ),
};
