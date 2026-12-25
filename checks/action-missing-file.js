import { posix } from "node:path";
import { ACTIONS, isObject } from "../src/workflow.js";

const KEYS = { node: ["main", "pre", "post"], docker: ["image"] };

function check(file, has) {
  const runs = file.yaml.data?.runs;
  if (!isObject(runs)) return [];
  const kind = /^node\d+$/i.test(runs.using) ? "node" : /^docker$/i.test(runs.using) ? "docker" : null;
  return (KEYS[kind] ?? []).flatMap((key) => {
    const value = runs[key];
    if (typeof value !== "string" || value.includes("${{")) return [];
    // An image can also come from a registry.
    if (/^docker:\/\//i.test(value)) return [];
    const path = posix.join(posix.dirname(file.path), value);
    // Some projects only add the folder with the build to their releases.
    const folder = posix.dirname(path);
    if (has(path) || (folder !== "." && !has(folder))) return [];
    return {
      file: file.path,
      line: file.yaml.line(["runs", key]),
      message: `"${path}" is not in the repository, so the action fails for everybody who uses it.`,
      fix: "Correct the path, or add the file to git. If a build creates it, it has to be there too.",
    };
  });
}

export default {
  id: "action-missing-file",
  title: "Action whose code is not in the repository",
  severity: "error",
  files: ACTIONS,
  run: ({ files, has }) => files.flatMap((file) => check(file, has)),
};
