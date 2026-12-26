import { isPrivate, untrustedEnv } from "../src/workflow-untrusted-helpers.js";
import { ACTIONS, stepLists, WORKFLOWS } from "../src/workflow.js";

const WRITES = /^(?!\s*#).*>>\s*["']?\$(?:\{(?:env:)?|env:)?(GITHUB_ENV|GITHUB_PATH)\b.*$/gm;

// Only these can have more than one line. A title or a branch cannot add another variable.
const LONG = /\.(body|message)$/;

function checkStep(file, owner, item) {
  if (typeof item.step.run !== "string") return [];
  const env = [...untrustedEnv(file, owner, item)];
  return file.yaml.matches([...item.path, "run"], WRITES).flatMap(({ match, line }) => {
    const [text, target] = match;
    const [name, value] =
      env.find(
        ([name, value]) =>
          (target === "GITHUB_PATH" || LONG.test(value)) && new RegExp(`\\$(\\{|env:)?${name}\\b`).test(text),
      ) ?? [];
    if (!name) return [];
    return {
      file: file.path,
      line,
      message:
        target === "GITHUB_PATH"
          ? `Anyone can choose the text of ${value}, and here it says where the next steps find their programs.`
          : `Anyone can choose the text of ${value}. With a second line, it sets any variable for the next steps, and so runs commands.`,
      fix: `Do not write $${name} to ${target}. Give it to each step that needs it with "env".`,
    };
  });
}

export default {
  id: "workflow-env-file-injection",
  title: "Text written by strangers saved for the next steps",
  severity: "error",
  files: [...WORKFLOWS, ...ACTIONS],
  run: ({ files }) =>
    files
      .filter((file) => !isPrivate(file))
      .flatMap((file) =>
        stepLists(file).flatMap((owner) => owner.steps.flatMap((item) => checkStep(file, owner, item))),
      ),
};
