import { isObject, WORKFLOWS } from "../src/workflow.js";

function problem({ data, errors, line }) {
  if (errors.length) {
    return {
      line: errors[0].line,
      message: `The workflow is not valid YAML: ${errors[0].message}.`.replace(/\.\.$/, "."),
      fix: "Correct the YAML at this line. Until then GitHub does not run the workflow.",
    };
  }
  if (!isObject(data)) {
    return {
      line: 1,
      message: "The workflow is empty or is not a map of keys.",
      fix: 'Add "on" and "jobs", or delete the file.',
    };
  }
  const missing = ["on", "jobs"].find((key) => !data[key]);
  if (missing) {
    return {
      line: line([missing]),
      message: `The workflow has no "${missing}", so GitHub rejects it.`,
      fix: missing === "on" ? 'Say which events start it, for example "on: push".' : "Add at least one job.",
    };
  }
}

export default {
  id: "workflow-syntax",
  title: "Workflow that GitHub cannot read",
  severity: "error",
  files: WORKFLOWS,
  run: ({ files }) =>
    files
      .filter((file) => file.readable)
      .map((file) => ({ file: file.path, ...problem(file.yaml) }))
      .filter(({ message }) => message),
};
