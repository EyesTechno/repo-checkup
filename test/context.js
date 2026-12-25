import { createContext } from "../src/context.js";
import { runChecks } from "../src/run.js";

// A context with the given files in memory: { path: text }. Use a text of null
// for a file that cannot be read. `others` adds links and submodules, or more
// about a file:
//   { path: "link", kind: "symlink", target: "a.txt" }
//   { path: "run.sh", executable: true, lineEnds: "crlf", ignored: true }
// `ignores` says which paths a .gitignore excludes, for files that do not exist.
export function contextOf(files, others = [], ignores = () => false) {
  const entries = new Map(Object.keys(files).map((path) => [path, { path, kind: "file" }]));
  for (const other of others) entries.set(other.path, { ...entries.get(other.path), ...other });
  const all = [...entries.values()];
  return createContext(all, (path) => files[path] ?? null, {
    lineEnds: (path) => entries.get(path).lineEnds ?? null,
    ignored: () => all.filter(({ ignored }) => ignored).map(({ path }) => path),
    ignores,
    target: (path) => entries.get(path).target ?? null,
  });
}

// The findings of one check, as the command would show them.
export function findings(check, files, others, ignores) {
  const { findings, failures } = runChecks([check], contextOf(files, others, ignores));
  if (failures.length) throw failures[0].error;
  return findings;
}

export const lines = (check, files, others) => findings(check, files, others).map(({ line }) => line);
