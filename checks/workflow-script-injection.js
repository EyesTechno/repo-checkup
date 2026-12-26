import { isPrivate, scriptPath, untrustedValue } from "../src/workflow-untrusted-helpers.js";
import { ACTIONS, stepLists, WORKFLOWS } from "../src/workflow.js";

// The lines inside << 'END', where the shell changes nothing. JSON cannot close
// it, because its texts have no line breaks.
function quotedLines(file, path) {
  const blocks = file.yaml.matches(path, /<<-?\s*(['"])(\w+)\1.*\n[\s\S]*?\n[ \t]*\2[ \t]*$/gm);
  return blocks.map(({ match, line }) => ({ first: line, last: line + match[0].split("\n").length - 1 }));
}

function checkStep(file, owner, item) {
  const path = scriptPath(item);
  if (!path) return [];
  const quoted = quotedLines(file, path);
  return file.yaml
    .matches(path, /\$\{\{([\s\S]*?)\}\}/g)
    .map(({ match, line }) => ({ line, text: match[1], value: untrustedValue(match[1], file, owner, item) }))
    .filter(({ value }) => value)
    .filter(
      ({ line, text }) =>
        !/^\s*tojson\([^()]*\)\s*$/i.test(text) ||
        !quoted.some(({ first, last }) => line > first && line < last),
    )
    .map(({ line, value }) => ({
      file: file.path,
      line,
      message: `Anyone can choose the text of ${value}, and here it becomes part of the script, so they can run commands.`,
      fix: 'Put the value in "env" and read the variable in the script, for example "$TITLE" with quotes.',
    }));
}

function check(file) {
  if (isPrivate(file)) return [];
  return stepLists(file).flatMap((owner) => owner.steps.flatMap((item) => checkStep(file, owner, item)));
}

export default {
  id: "workflow-script-injection",
  title: "Script that includes text written by strangers",
  severity: "error",
  files: [...WORKFLOWS, ...ACTIONS],
  run: ({ files }) => files.flatMap(check),
};
