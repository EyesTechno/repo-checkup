import { CONFIG_FILE, parseConfig } from "./config.js";
import { createContext } from "./context.js";
import { changedPaths, createFacts, createReader, trackedEntries } from "./git.js";
import { runChecks } from "./run.js";

// Checks the repository that starts in `root`, with its config. `all` are the checks
// that exist, `only` the names of the ones to run (none means the ones that the config
// leaves on), and `since` a commit, to report only the files changed after it.
export function checkup(root, all, { only = [], since } = {}) {
  const ids = all.map(({ id }) => id);
  const read = createReader(root);
  const config = parseConfig(read(CONFIG_FILE), ids);
  const checks = all.filter(({ id }) => (only.length ? only.includes(id) : !config.off.includes(id)));
  const context = createContext(trackedEntries(root), read, createFacts(root));
  const changed = since === undefined ? undefined : changedPaths(root, since);
  const { findings, failures } = runChecks(checks, context, { ...config, ids, changed });
  return { config, checks, files: context.paths.length, findings, failures };
}
