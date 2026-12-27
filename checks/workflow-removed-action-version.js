import { parseUses, versionOf } from "../src/workflow-uses-helpers.js";
import { ACTIONS, isOff, stepLists, WORKFLOWS } from "../src/workflow.js";

const before = (first) => (version) => version[0] < first;

// GitHub also shut down the versions of cache made before its new service.
const oldCache = ([major, minor]) =>
  major < 3 || (major === 3 && minor < 4) || (major === 4 && minor < 2);

// Action: which versions fail, and the first one to use now.
const REMOVED = {
  "actions/upload-artifact": [before(4), "v4"],
  "actions/download-artifact": [before(4), "v4"],
  "actions/upload-pages-artifact": [before(3), "v3"],
  "actions/deploy-pages": [before(4), "v4"],
  "actions/cache": [oldCache, "v4.2.0"],
};

function check(file) {
  const steps = stepLists(file).flatMap((owner) => (isOff(owner.job) ? [] : owner.steps));
  return steps.flatMap(({ step, path }) => {
    const uses = parseUses(step.uses);
    const [fails, first] = REMOVED[uses?.name] ?? [];
    const version = fails && versionOf(uses.ref);
    if (!version || !fails(version) || isOff(step)) return [];
    return {
      file: file.path,
      line: file.yaml.line([...path, "uses"]),
      message: `GitHub shut down ${uses.name}@${uses.ref}, so this step fails.`,
      fix: `Use ${first} or later, and read its release notes, because some options changed.`,
      cause: `${uses.name}@${uses.ref}`,
    };
  });
}

export default {
  id: "workflow-removed-action-version",
  title: "Version of an action that GitHub shut down",
  severity: "error",
  files: [...WORKFLOWS, ...ACTIONS],
  run: ({ files }) => files.flatMap(check),
};
