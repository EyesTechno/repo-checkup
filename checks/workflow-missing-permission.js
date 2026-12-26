import { parseUses, versionOf } from "../src/workflow-uses-helpers.js";
import { isObject, isOff, stepLists, WORKFLOWS } from "../src/workflow.js";

const TOKENS = [
  "token",
  "github_token",
  "github-token",
  "repo-token",
  "personal_token",
  "deploy_key",
  "ssh-key",
];

const isOwn = (value) =>
  value === undefined || /^\s*\$\{\{\s*(github\.token|secrets\.GITHUB_TOKEN)\s*\}\}\s*$/i.test(value);

// If the step uses another token, the permissions of the job do not matter.
function ownToken(step) {
  const inputs = isObject(step.with) ? step.with : {};
  const values = TOKENS.map((name) => inputs[name]).concat(
    isObject(step.env) ? step.env.GITHUB_TOKEN : undefined,
  );
  return values.every(isOwn);
}

// From v2.5.3 on, action-gh-release only reads the variable if "token" is empty.
function ignoresVariable({ uses }) {
  const [major, minor = Infinity, patch = Infinity] = versionOf(parseUses(uses).ref) ?? [0];
  return major > 2 || (major === 2 && (minor > 5 || (minor === 5 && patch >= 3)));
}

const CONTENTS = { needs: ["contents"], when: ownToken };
const PULL_REQUEST = { needs: ["contents", "pull-requests"], when: ownToken };
const ATTEST = { needs: ["id-token", "attestations"], when: ownToken };

// What each action needs to write, from its docs.
const ACTIONS = {
  "actions/deploy-pages": { needs: ["pages", "id-token"], when: ownToken },
  "actions/attest": ATTEST,
  "actions/attest-build-provenance": ATTEST,
  "actions/attest-sbom": ATTEST,
  "actions/labeler": { needs: ["pull-requests"], when: ownToken },
  "github/codeql-action/analyze": {
    needs: ["security-events"],
    when: (step) => ownToken(step) && !/^(never|false)$/.test(step.with?.upload ?? ""),
  },
  "github/codeql-action/upload-sarif": { needs: ["security-events"], when: ownToken },
  "softprops/action-gh-release": {
    needs: ["contents"],
    when: (step) => (ignoresVariable(step) ? isOwn(step.with?.token) : ownToken(step)),
  },
  "peaceiris/actions-gh-pages": {
    needs: ["contents"],
    when: (step) => ownToken(step) && !step.with?.external_repository,
  },
  "jamesives/github-pages-deploy-action": {
    needs: ["contents"],
    when: (step) => ownToken(step) && !step.with?.["repository-name"],
  },
  "peter-evans/create-pull-request": PULL_REQUEST,
  "pypa/gh-action-pypi-publish": {
    needs: ["id-token"],
    when: (step) => !step.with?.password && !step.with?.user,
  },
};

function check(file) {
  const top = file.yaml.data?.permissions;
  return stepLists(file).flatMap(({ id, job, steps }) => {
    // Without any, they depend on the settings or on the workflow that calls this one.
    const permissions = job.permissions ?? top;
    if (id === undefined || isOff(job) || !(isObject(permissions) || permissions === "read-all")) return [];
    return steps.flatMap(({ step, path }) => {
      const uses = parseUses(step.uses);
      const name = uses?.kind === "remote" ? [uses.name, uses.path].filter(Boolean).join("/") : "";
      const { needs = [], when } = ACTIONS[name] ?? {};
      const missing = needs.filter((need) => permissions[need] !== "write");
      if (!missing.length || isOff(step) || !when(step)) return [];
      const list = missing.map((need) => `"${need}: write"`).join(" and ");
      return {
        file: file.path,
        line: file.yaml.line([...path, "uses"]),
        message: `${name} needs ${list}, and the permissions of this job do not give it, so the step fails.`,
        fix: job.permissions
          ? `Add ${list} to the "permissions" of the job "${id}".`
          : `Give the job "${id}" its own "permissions" with ${list}, and the ones it has now.`,
      };
    });
  });
}

export default {
  id: "workflow-missing-permission",
  title: "Job without a permission that its action needs",
  severity: "error",
  files: WORKFLOWS,
  run: ({ files }) => files.flatMap(check),
};
