import { ACTIONS, steps, WORKFLOWS } from "../src/workflow.js";

const COMMANDS = {
  "set-env": 'echo "NAME=value" >> "$GITHUB_ENV"',
  "add-path": 'echo "/some/folder" >> "$GITHUB_PATH"',
};

function check(file) {
  // This setting turns the commands on again.
  if (file.text.includes("ACTIONS_ALLOW_UNSECURE_COMMANDS")) return [];
  return steps(file)
    .flatMap(({ path }) => file.yaml.matches([...path, "run"], /::(?:(set-env) name=|(add-path)::)/g))
    .filter(({ line }) => !/^\s*#/.test(file.lines[line - 1]))
    .map(({ match, line }) => ({
      file: file.path,
      line,
      message: `GitHub disabled the command "::${match[1] ?? match[2]}", so this step fails.`,
      fix: `Write to the file instead: ${COMMANDS[match[1] ?? match[2]]}.`,
    }));
}

export default {
  id: "workflow-disabled-command",
  title: "Workflow command that GitHub disabled",
  severity: "error",
  files: [...WORKFLOWS, ...ACTIONS],
  run: ({ files }) => files.flatMap(check),
};
