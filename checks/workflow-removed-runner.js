import { matrixParts, matrixValues } from "../src/workflow-matrix-helpers.js";
import { isObject, isOff, jobs, WORKFLOWS } from "../src/workflow.js";

const UBUNTU = "ubuntu-24.04 or ubuntu-latest";
const WINDOWS = "windows-2022 or windows-latest";
const MACOS = "macos-15 or macos-latest, or macos-15-intel if it needs an Intel processor";

// Image: when it was removed and what to use now.
const REMOVED = {
  "ubuntu-16.04": ["September 2021", UBUNTU],
  "ubuntu-18.04": ["April 2023", UBUNTU],
  "ubuntu-20.04": ["April 2025", UBUNTU],
  "windows-2016": ["March 2022", WINDOWS],
  "windows-2019": ["June 2025", WINDOWS],
  "macos-10.15": ["December 2022", MACOS],
  "macos-11": ["June 2024", MACOS],
  "macos-12": ["December 2024", MACOS],
  "macos-13": ["December 2025", MACOS],
  "macos-14": ["November 2026", MACOS],
};

const removed = (label) => REMOVED[label.toLowerCase().replace(/^(macos-\d+)-x?large$/, "$1")];

// Every label a job can ask for, as { label, path }.
function labels(owner, value, path) {
  if (Array.isArray(value)) {
    // Self-hosted runners can have any label.
    if (value.some((label) => /self-hosted/i.test(label))) return [];
    return value.flatMap((label, i) => labels(owner, label, [...path, i]));
  }
  // Neither can the labels of a group be known.
  if (isObject(value)) return value.group ? [] : labels(owner, value.labels, [...path, "labels"]);
  if (typeof value !== "string") return [];

  const parts = matrixParts(value);
  if (parts) {
    const { before, name, after } = parts;
    return matrixValues(owner, name).flatMap((item) =>
      before || after
        ? { label: `${before}${item.value}${after}`, path: item.path }
        : labels({ job: {} }, item.value, item.path),
    );
  }
  if (!value.includes("${{")) return [{ label: value, path }];
  // The texts in an expression, except the ones that are only compared.
  const results = value.replace(/[=!]=\s*'[^']*'|'[^']*'\s*[=!]=/g, "");
  return [...results.matchAll(/'([^']*)'/g)].map((match) => ({ label: match[1], path }));
}

function check(file) {
  const found = new Map();
  for (const owner of jobs(file)) {
    if (isOff(owner.job)) continue;
    for (const { label, path } of labels(owner, owner.job["runs-on"], [...owner.path, "runs-on"])) {
      if (!removed(label)) continue;
      const [date, instead] = removed(label);
      const line = file.yaml.line(path);
      found.set(`${line} ${label}`, {
        file: file.path,
        line,
        message: `GitHub removed the ${label} runners in ${date}, so this job cannot start.`,
        fix: `Use ${instead}.`,
        cause: label.toLowerCase(),
      });
    }
  }
  return [...found.values()];
}

export default {
  id: "workflow-removed-runner",
  title: "Job that asks for a runner that no longer exists",
  severity: "error",
  files: WORKFLOWS,
  run: ({ files }) => files.flatMap(check),
};
