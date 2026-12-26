import { posix } from "node:path";
import { parseUses } from "./workflow-uses-helpers.js";
import { isObject } from "./workflow.js";

const isCheckout = ({ step }) => parseUses(step.uses)?.name === "actions/checkout";

// The steps of a job that run after its files are the ones of this repository,
// in their usual place. None if they can be from another place or branch.
export function stepsWithOwnFiles(steps) {
  const checkouts = steps.filter(isCheckout);
  if (checkouts.length !== 1) return [];
  const { with: inputs = {} } = checkouts[0].step;
  if (!isObject(inputs) || inputs.path || inputs.repository) return [];
  // The ref of an event is a version of the same code. Another one can be anything.
  if (inputs.ref && !/github\./.test(inputs.ref)) return [];
  return steps.slice(steps.indexOf(checkouts[0]) + 1);
}

const WORKSPACE = /^\s*(?:\$\{\{\s*github\.workspace\s*\}\}|"?\$\{?GITHUB_WORKSPACE\}?"?)(?=\/|\s*$)/;

// A folder from the top of the repository ("" is the top), or undefined if it is not known.
function move(folder, target) {
  const inside = target.replace(WORKSPACE, "");
  const from = inside === target ? folder : "";
  const text = (inside === target ? target : `.${inside}`).trim().replace(/^(["'])(.*)\1$/, "$2");
  if (from === undefined || !text || /^[/~-]|[$`*\\]/.test(text)) return;
  const path = posix.normalize(posix.join(from || ".", text)).replace(/\/$/, "");
  if (path.startsWith("..")) return;
  return path === "." ? "" : path;
}

// The separators && || ; and |, or the part between two of them. Quotes are kept whole.
const PARTS = /&&|\|\||[;|]|(?:[^&|;'"\\]|\\.|'[^']*'|"(?:[^"\\]|\\.)*"|&(?!&))+/g;

// The lines of a script as { text, line }, with the ones that end in \ joined.
function scriptLines(file, path) {
  const lines = [];
  let open = false;
  let folded = false;
  for (const { match, line } of file.yaml.matches(path, /[^\n]+/g)) {
    const text = match[0].trim();
    if (!lines.length && /^[|>][-+\d]*(\s+#.*)?$/.test(text)) {
      // YAML makes one line of a text that starts with ">".
      folded = text.startsWith(">");
      continue;
    }
    if (lines.length && (open || folded)) lines.at(-1).text += ` ${text}`;
    else lines.push({ text, line });
    open = text.endsWith("\\") && !text.startsWith("#");
    if (open) lines.at(-1).text = lines.at(-1).text.slice(0, -1);
  }
  return lines;
}

// The commands of a "run" as { text, line, folder }. The folder is undefined if it is not known.
export function commands(file, { job }, { step, path }) {
  const places = [step, job.defaults?.run, file.yaml.data?.defaults?.run];
  const place = places.find((item) => isObject(item) && item["working-directory"] !== undefined);
  let folder = place ? move("", String(place["working-directory"])) : "";
  const found = [];

  for (const { text, line } of scriptLines(file, [...path, "run"])) {
    if (text.startsWith("#")) continue;
    // After this, the lines can be text instead of commands.
    const bare = text.replace(/\\.|'[^']*'|"(?:[^"\\]|\\.)*"/g, "");
    if (/<<-?\s*\w|<<-?\s*$|['"]/.test(bare)) break;
    const before = folder;
    for (const [part] of text.matchAll(PARTS)) {
      if (/^[&|;]+$/.test(part)) continue;
      const command = part
        .trim()
        .replace(/^[({]\s*/, "")
        .replace(/\s*[)}]$/, "");
      const target = /^cd\s+(.+)$/.exec(command)?.[1];
      if (target) folder = move(folder, target);
      else if (/^(cd|pushd|popd)\b/.test(command)) folder = undefined;
      else if (command) found.push({ text: command, line, folder });
    }
    // Between parentheses, "cd" only lasts until they close.
    if (/^\(.*\)$/.test(text)) folder = before;
    else if (/[()]/.test(text) && folder !== before) folder = undefined;
  }
  return found;
}

// If a workflow only runs when another repository calls it, its files are not known.
export function isForOthers(file, files) {
  const on = file.yaml.data?.on;
  const events = isObject(on) ? Object.keys(on) : [on].flat();
  if (events.length !== 1 || events[0] !== "workflow_call") return false;
  return !files.some((other) =>
    Object.values(other.yaml.data?.jobs ?? {}).some((job) => {
      const uses = parseUses(job?.uses);
      return uses && uses.kind !== "remote" && uses.path === file.path;
    }),
  );
}

// The folder and its parents, up to the top.
export function parents(folder) {
  const all = [folder];
  while (folder) {
    folder = folder.includes("/") ? folder.slice(0, folder.lastIndexOf("/")) : "";
    all.push(folder);
  }
  return all;
}

export const inFolder = (folder, name) => (folder ? `${folder}/${name}` : name);
