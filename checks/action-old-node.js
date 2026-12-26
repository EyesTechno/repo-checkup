import { ACTIONS } from "../src/workflow.js";

function check(file) {
  const using = file.yaml.data?.runs?.using;
  if (!/^node(12|16|20)$/i.test(using)) return [];
  return {
    file: file.path,
    line: file.yaml.line(["runs", "using"]),
    message: `GitHub no longer has ${using}, so this action runs with Node.js 24, which its code may not expect.`,
    fix: 'Try it with Node.js 24 and write "using: node24".',
  };
}

export default {
  id: "action-old-node",
  title: "Action for a version of Node.js that GitHub removed",
  severity: "warning",
  files: ACTIONS,
  run: ({ files }) => files.flatMap(check),
};
