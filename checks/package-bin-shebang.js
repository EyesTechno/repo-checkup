import { PACKAGES, packages, textEntries } from "../src/package-helpers.js";
import { resolveFrom } from "../src/path-helpers.js";

const EXAMPLES = /(^|\/)(examples?|demos?|templates?)\//;
const SCRIPT = /(\.[cm]?js|(^|\/)[^./]+)$/;

function check({ file, data, folder }, { file: find }) {
  if (EXAMPLES.test(file.path)) return [];
  const bins = typeof data.bin === "string" ? [["", data.bin]] : textEntries(data.bin);
  return bins.flatMap(([name, target]) => {
    const program = find(resolveFrom(folder, target) ?? "");
    if (!program?.readable || !SCRIPT.test(program.path) || program.text.startsWith("#!")) return [];
    return {
      file: program.path,
      line: 1,
      message: `This is the command "${name || data.name || file.path}", but its first line does not say that Node.js runs it, so it fails on Linux and macOS.`,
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
