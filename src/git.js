import { execFileSync } from "node:child_process";
import { lstatSync, readFileSync, realpathSync } from "node:fs";
import { join, sep } from "node:path";

const MAX_BYTES = 1024 * 1024;
const KINDS = { 120000: "symlink", 160000: "submodule" };

function git(path, args) {
  const env = { ...process.env };
  // Set inside hooks, where they would point to another repository.
  for (const name of ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE", "GIT_PREFIX"]) delete env[name];
  // A repository can name a program to run in core.fsmonitor. Never run it.
  return execFileSync("git", ["-c", "core.fsmonitor=false", "-C", path, ...args], {
    encoding: "utf8",
    env,
    maxBuffer: 256 * MAX_BYTES,
    stdio: ["ignore", "pipe", "pipe"],
  });
}

export function findRoot(path) {
  try {
    return realpathSync(git(path, ["rev-parse", "--show-toplevel"]).replace(/\r?\n$/, ""));
  } catch (error) {
    if (error.code === "ENOENT" && error.path === "git") throw new Error("git is not installed");
    const reason = String(error.stderr ?? "")
      .trim()
      .split("\n")[0];
    throw new Error(`cannot read a git repository at ${path}${reason ? ` (${reason})` : ""}`);
  }
}

export function trackedEntries(root) {
  const entries = new Map();
  for (const record of git(root, ["ls-files", "--stage", "-z"]).split("\0")) {
    const tab = record.indexOf("\t");
    if (tab < 0) continue;
    const path = record.slice(tab + 1);
    entries.set(path, { path, kind: KINDS[record.slice(0, 6)] ?? "file" });
  }
  return [...entries.values()];
}

// Reads a text file. Null if it is a link, leads outside the repository, or is
// missing, binary or larger than 1 MB.
export function createReader(root) {
  return (path) => {
    const full = join(root, path);
    try {
      const stat = lstatSync(full);
      if (!stat.isFile() || stat.size > MAX_BYTES) return null;
      // A parent folder can be a link too.
      if (!realpathSync(full).startsWith(root.endsWith(sep) ? root : root + sep)) return null;
      const bytes = readFileSync(full);
      if (bytes.subarray(0, 8000).includes(0)) return null;
      return bytes.toString("utf8").replace(/^\uFEFF/, "");
    } catch {
      return null;
    }
  };
}
