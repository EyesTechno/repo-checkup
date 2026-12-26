import { isPrivate, printed, scriptPath, untrustedEnv } from "../src/workflow-untrusted-helpers.js";
import { ACTIONS, stepLists, WORKFLOWS } from "../src/workflow.js";

function checkStep(file, owner, item) {
  const path = scriptPath(item);
  if (!path) return [];
  const env = new Map(
    [...untrustedEnv(file, owner, item)].map(([name, value]) => [name.toLowerCase(), { name, value }]),
  );
  return file.yaml.matches(path, /\$\{\{([\s\S]*?)\}\}/g).flatMap(({ match, line }) => {
    const names = [...printed(match[1]).matchAll(/(?<![\w.-])env\.([\w-]+)(?!\s*[=!<>])/g)].map(
      (read) => read[1],
    );
    const found = names.map((name) => env.get(name)).find(Boolean);
    if (!found) return [];
    return {
      file: file.path,
      line,
      message: `Anyone can choose the text of ${found.value}, and \${{ env.${found.name} }} puts it in the script, so they can run commands.`,
      fix: `Read the variable in the script itself, such as "$${found.name}" with quotes.`,
    };
  });
}

export default {
  id: "workflow-indirect-injection",
  title: "Variable with text written by strangers put in a script",
  severity: "error",
  files: [...WORKFLOWS, ...ACTIONS],
  run: ({ files }) =>
    files
      .filter((file) => !isPrivate(file))
      .flatMap((file) =>
        stepLists(file).flatMap((owner) => owner.steps.flatMap((item) => checkStep(file, owner, item))),
      ),
};
