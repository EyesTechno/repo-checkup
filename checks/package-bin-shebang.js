import { PACKAGES, packages, textEntries } from "../src/package-helpers.js";
import { resolveFrom } from "../src/path-helpers.js";

const EXAMPLES = /(^|\/)(examples?|demos?|templates?)\//;
const SCRIPT = /(\.[cm]?js|(^|\/)[^./]+)$/;

// The package managers that start a .js file with Node.js, whatever its first line is.
// Only the people of the project use a private package, so npm never installs it.
const STARTERS = ["pnpm-lock.yaml", "pnpm-workspace.yaml", ".yarnrc.yml"];

function check({ file, data, folder }, { file: find, has }) {
  if (EXAMPLES.test(file.path) || (data.private === true && STARTERS.some(has))) return [];
  const bins = typeof data.bin === "string" ? [["", data.bin]] : textEntries(data.bin);
  return bins.flatMap(([name, target]) => {
    const program = find(resolveFrom(folder, target) ?? "");
    if (!program?.readable || !SCRIPT.test(program.path) || program.text.startsWith("#!")) return [];
    const command = name || data.name || file.path;
    return {
      file: program.path,
      line: 1,
      message:
        `This is the command "${command}", but its first line does not say that Node.js runs it, ` +
        "so it fails on Linux and macOS.",
      fix: 'Start the file with "#!/usr/bin/env node".',
    };
  });
}

export default {
  id: "package-bin-shebang",
  title: "Command that does not start with #!",
  severity: "error",
  files: PACKAGES,
  run: (context) => packages(context.files).flatMap((item) => check(item, context)),
};
