import { isTest } from "../src/path-helpers.js";

const SHELL = /\.(sh|bash|zsh|ksh)$/i;

const isScript = (file) => SHELL.test(file.path) || (file.executable && file.text.startsWith("#!"));

export default {
  id: "file-script-line-ends",
  title: "Script with Windows line ends",
  severity: "error",
  files: ["**"],
  run: ({ files }) =>
    files
      .filter((file) => !isTest(file.path) && isScript(file) && file.lineEnds === "crlf")
      .map((file) => ({
        file: file.path,
        line: 1,
        message: "This script is stored with Windows line ends, so it does not run on Linux or macOS.",
        fix:
          'Add a line such as "*.sh text eol=lf" to .gitattributes for this file, ' +
          'and run "git add --renormalize .".',
      })),
};
