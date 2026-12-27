import { ACTIONS } from "../src/workflow.js";

// Actions that only a test reads. A folder called "test" can be a real one, as in .github/actions/test.
const FIXTURE = /(^|\/)(fixtures?|testdata|__\w+__)\//i;

function check(file) {
  if (FIXTURE.test(file.path)) return [];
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
