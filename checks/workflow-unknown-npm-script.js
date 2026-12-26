import {
  commands,
  inFolder,
  isForOthers,
  parents,
  stepsWithOwnFiles,
} from "../src/workflow-files-helpers.js";
import { isObject, stepLists, WORKFLOWS } from "../src/workflow.js";

// Options that can come before the name, without the ones whose value is the next word.
const FLAGS = String.raw`(?:\s+(?:-[sqd]|--(?:silent|quiet|verbose|if-present|ignore-scripts|no-[\w-]+|[\w-]+=\S+)))*`;
// A name such as build:$TARGET is not known, so it has to end at a space.
const RUN = new RegExp(
  String.raw`^(?:\w+=\S+\s+)*npm (?:(?:run|run-script)(${FLAGS})\s+(\w[\w:.-]*)|(test|t))(?=\s|$)(.*)$`,
);
// Options that run it in another folder, or accept that it is missing.
const ELSEWHERE = /(^|\s)(--prefix|-C|-w|--workspace|--workspaces|-ws|--if-present)\b/;
// npm has "env" even if nobody defines it, and runs server.js if there is no "start".
const isBuiltIn = (name, home, has) =>
  name === "env" || (name === "start" && has(inFolder(home, "server.js")));
// Steps that can change the files.
const CHANGES =
  /\bgit (clone|checkout|switch|pull|restore)\b|\bnpm (init|create|pkg)\b|\btar\b|unzip|package\.json/;

function check(file, context) {
  return stepLists(file)
    .filter(({ id }) => id !== undefined)
    .flatMap((owner) => {
      const own = stepsWithOwnFiles(owner.steps);
      const until = own.findIndex(
        ({ step }) => CHANGES.test(step.run ?? "") || /download-artifact/.test(step.uses ?? ""),
      );
      return (until < 0 ? own : own.slice(0, until)).flatMap((item) => commands(file, owner, item));
    })
    .flatMap(({ text, line, folder }) => {
      const [, before = "", named, test, after] = RUN.exec(text) ?? [];
      const name = named ?? (test && "test");
      if (!name || folder === undefined || ELSEWHERE.test(`${before} ${after.split(/\s--\s/)[0]}`)) return [];

      const home = parents(folder).find((parent) => context.has(inFolder(parent, "package.json")));
      const path = home !== undefined && inFolder(home, "package.json");
      const manifest = path && context.file(path)?.json.data;
      if (!isObject(manifest) || (manifest.scripts !== undefined && !isObject(manifest.scripts))) return [];
      const scripts = Object.keys(manifest.scripts ?? {});
      if (scripts.includes(name) || isBuiltIn(name, home, context.has)) return [];
      return {
        file: file.path,
        line,
        message: `${path} has no script called "${name}", so this step fails.`,
        fix: scripts.length
          ? `Use one that exists (${scripts.slice(0, 8).join(", ")}${scripts.length > 8 ? "…" : ""}) or add it.`
          : 'Add it to "scripts", or remove this command.',
      };
    });
}

export default {
  id: "workflow-unknown-npm-script",
  title: "Command for an npm script that does not exist",
  severity: "error",
  files: WORKFLOWS,
  run: (context) =>
    context.files.filter((file) => !isForOthers(file, context.files)).flatMap((file) => check(file, context)),
};
