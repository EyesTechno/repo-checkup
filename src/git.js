import { execFileSync } from "node:child_process";
import { lstatSync, readFileSync, readlinkSync, realpathSync } from "node:fs";
import { dirname, join, sep } from "node:path";

const MAX_BYTES = 1024 * 1024;
// npm needs one long file for all the dependencies, which are often thousands.
const LOCKFILE = /(^|\/)(package-lock|npm-shrinkwrap)\.json$/;
const KINDS = { 120000: "symlink", 160000: "submodule" };

function git(path, args) {
  const env = { ...process.env };
  // Set inside hooks, where they would point to another repository.
  for (const name of ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE", "GIT_PREFIX"]) delete env[name];
  // In a partial clone git would download what is missing, with a program that
  // the repository can choose. Never do that.
  env.GIT_NO_LAZY_FETCH = "1";
  env.GIT_ALLOW_PROTOCOL = "none";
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
    const mode = record.slice(0, 6);
    const kind = KINDS[mode] ?? "file";
    entries.set(path, { path, kind, executable: mode === "100755" });
  }
  return [...entries.values()];
}

const withSep = (path) => (path.endsWith(sep) ? path : path + sep);
const isInside = (root, path) => withSep(realpathSync(path)).startsWith(withSep(root));

// Reads a text file. Null if it is a link, leads outside the repository, or is
// missing, binary or larger than 1 MB (20 MB for a lockfile of npm).
export function createReader(root) {
  return (path) => {
    const full = join(root, path);
    try {
      const stat = lstatSync(full);
      const max = LOCKFILE.test(path) ? 20 * MAX_BYTES : MAX_BYTES;
      if (!stat.isFile() || stat.size > max) return null;
      // A parent folder can be a link too.
      if (!isInside(root, full)) return null;
      const bytes = readFileSync(full);
      if (bytes.subarray(0, 8000).includes(0)) return null;
      return bytes.toString("utf8").replace(/^\uFEFF/, "");
    } catch {
      return null;
    }
  };
}

// The programs that the config of the repository names to convert files are
// replaced by nothing, because comparing the files would run them.
function withoutFilters(root) {
  let names = [];
  try {
    const keys = git(root, ["config", "--null", "--name-only", "--get-regexp", "^filter\\."]);
    names = keys.split("\0").filter(Boolean);
  } catch (error) {
    // 1 is "there are none".
    if (error.status !== 1) throw error;
  }
  return names.flatMap((name) => ["-c", `${name}=${name.endsWith(".required") ? "false" : ""}`]);
}

// The paths that are different from a commit, also with changes that are not
// committed yet. It starts from where the current branch and the commit split.
export function changedPaths(root, ref) {
  let start;
  try {
    start = git(root, ["rev-parse", "--verify", "--quiet", "--end-of-options", `${ref}^{commit}`]).trim();
  } catch {
    throw new Error(`there is no commit called "${ref}" here. In a workflow, fetch it first`);
  }
  try {
    start = git(root, ["merge-base", start, "HEAD"]).trim();
  } catch {
    // Without the whole history, compare with the commit itself.
  }
  // Unlike "diff-index", "diff" leaves out files that only have another date (and
  // may save the new date in the index, as "git status" does). It follows the settings of whoever runs it, so the ones that matter are set here.
  const config = [...withoutFilters(root), "-c", "diff.autoRefreshIndex=true"];
  const options = [
    "--no-ext-diff",
    "--no-textconv",
    "--no-renames",
    "--no-relative",
    "--ignore-submodules=dirty",
  ];
  const compare = ["diff", "--name-only", "-z", ...options, start, "--"];
  return new Set(
    git(root, [...config, ...compare])
      .split("\0")
      .filter(Boolean),
  );
}

const LINE_ENDS = { "i/lf": "lf", "i/crlf": "crlf", "i/mixed": "mixed" };

function once(get) {
  let value;
  return () => (value ??= get());
}

// What else git knows about the paths. Each part is only asked for when a check
// needs it, because in large repositories it takes time.
export function createFacts(root) {
  const lineEnds = once(() => {
    const all = new Map();
    for (const record of git(root, ["ls-files", "--eol", "-z"]).split("\0")) {
      const tab = record.indexOf("\t");
      all.set(record.slice(tab + 1), LINE_ENDS[record.split(/\s/, 1)[0]] ?? null);
    }
    return all;
  });
  // Only the .gitignore files, not the settings or the system of whoever runs this.
  const rules = "--exclude-per-directory=.gitignore";
  const ignored = once(() =>
    git(root, ["-c", "core.ignoreCase=false", "ls-files", "--cached", "--ignored", rules, "-z"])
      .split("\0")
      .filter(Boolean),
  );

  return {
    lineEnds: (path) => lineEnds().get(path) ?? null,
    ignored,
    ignores(path) {
      try {
        git(root, ["-c", "core.excludesFile=", "check-ignore", "--quiet", "--no-index", "--", path]);
        return true;
      } catch (error) {
        // 1 is "no". Anything else is "cannot tell", as for a path under a link.
        return error.status !== 1;
      }
    },
    target(path) {
      const full = join(root, path);
      try {
        if (!isInside(root, dirname(full))) return null;
        const stat = lstatSync(full);
        if (stat.isSymbolicLink()) return readlinkSync(full);
        // On Windows git can write links as files that hold the target.
        return stat.isFile() && stat.size < 4096 ? readFileSync(full, "utf8") : null;
      } catch {
        return null;
      }
    },
  };
}
