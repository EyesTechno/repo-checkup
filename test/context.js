import { createContext } from "../src/context.js";
import { runChecks } from "../src/run.js";

// A context with the given files in memory: { path: text }. Use a text of null
// for a file that cannot be read.
export function contextOf(files, others = []) {
  const entries = Object.keys(files).map((path) => ({ path, kind: "file" }));
  return createContext([...entries, ...others], (path) => files[path]);
}

// The findings of one check, as the command would show them.
export function findings(check, files, others) {
  const { findings, failures } = runChecks([check], contextOf(files, others));
  if (failures.length) throw failures[0].error;
  return findings;
}

export const lines = (check, files, others) => findings(check, files, others).map(({ line }) => line);
