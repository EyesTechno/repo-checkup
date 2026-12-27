import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdtempSync,
  readFileSync,
  readlinkSync,
  realpathSync,
  rmSync,
  statSync,
  utimesSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve, sep } from "node:path";

const MAX_BYTES = 1024 * 1024;
// npm needs one long file for all the dependencies, which are often thousands.
const LOCKFILE = /(^|\/)(package-lock|npm-shrinkwrap)\.json$/;
const KINDS = { 120000: "symlink", 160000: "submodule" };

function git(path, args, extra, input) {
  const env = { ...process.env };
  // Set inside hooks, where they would point to another repository.
  for (const name of ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE", "GIT_PREFIX"]) delete env[name];
  // In a partial clone git would download what is missing, with a program that
  // the repository can choose. Never do that.
  env.GIT_NO_LAZY_FETCH = "1";
  env.GIT_ALLOW_PROTOCOL = "none";
  // A repository can name a program to run in core.fsmonitor, and have hooks. Never run them.
  const safe = ["-c", "core.fsmonitor=false", "-c", "core.hooksPath=/dev/null"];
  return execFileSync("git", [...safe, "-C", path, ...args], {
    encoding: "utf8",
    env: { ...env, ...extra },
    maxBuffer: 256 * MAX_BYTES,
    input,
    stdio: [input === undefined ? "ignore" : "pipe", "pipe", "pipe"],
  });
}

export function findRoot(path) {
  try {
    return realpathSync(git(path, ["rev-parse", "--show-toplevel"]).replace(/\r?\n$/, ""));
  } catch (error) {
    if (error.code === "ENOENT" && error.path === "git") throw new Error("git is not installed");
    if (!existsSync(path)) throw new Error(`there is no folder called "${path}"`);
    const reason = String(error.stderr ?? "")
      .trim()
      .split("\n")[0];
    const hint = reason.includes("not a git repository")
      ? ". Run it in the folder of a project that uses git, or write the path of one"
      : "";
    throw new Error(`cannot read a git repository at ${path}${reason ? ` (${reason})` : ""}${hint}`);
  }
}

// Where git keeps the data of a repository. It is not always inside: a worktree uses
// the folder of the main one, and a file called .git can name any other.
export const gitFolders = (root) =>
  ["--git-dir", "--git-common-dir"].map((option) =>
    resolve(root, git(root, ["rev-parse", option]).replace(/\r?\n$/, "")),
  );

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

// The same for many folders. Each one takes a while, because every parent is looked up.
function createInside(root) {
  const known = new Map();
  return (folder) => {
    if (!known.has(folder)) known.set(folder, isInside(root, folder));
    return known.get(folder);
  };
}

// Reads a text file. Null if it is a link, leads outside the repository, or is
// missing, binary or larger than 1 MB (20 MB for a lockfile of npm).
export function createReader(root) {
  const isFolderInside = createInside(root);
  return (path) => {
    const full = join(root, path);
    try {
      const stat = lstatSync(full);
      const max = LOCKFILE.test(path) ? 20 * MAX_BYTES : MAX_BYTES;
      if (!stat.isFile() || stat.size > max) return null;
      // A parent folder can be a link too.
      if (!isFolderInside(dirname(full))) return null;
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
  return names.flatMap((name) => {
    const required = name.endsWith(".required");
    // With "-c", the name ends at the first "=", so another option would be set.
    if (name.includes("=")) return [`--config-env=${name}=${required ? "CHECKUP_FALSE" : "CHECKUP_EMPTY"}`];
    return ["-c", `${name}=${required ? "false" : ""}`];
  });
}

// Calls `use` with a copy of the index, because comparing the files saves their
// new dates in it, and locks it for whoever is using git at the same time.
function withIndexCopy(root, use) {
  const folder = mkdtempSync(join(tmpdir(), "repo-checkup-index-"));
  try {
    const index = resolve(root, git(root, ["rev-parse", "--git-path", "index"]).replace(/\r?\n$/, ""));
    const copy = join(folder, "index");
    try {
      copyFileSync(index, copy);
      // Git compares the content of the files that are newer than the index. With the
      // date of the copy, it would miss the ones that changed just after the original.
      const seconds = Math.floor(statSync(index).mtimeMs / 1000);
      utimesSync(copy, seconds, seconds);
    } catch (error) {
      // Without an index, git takes it as empty.
      if (error.code !== "ENOENT") throw error;
    }
    return use(copy);
  } finally {
    rmSync(folder, { recursive: true, force: true, maxRetries: 3 });
  }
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
  // Unlike "diff-index", "diff" leaves out files that only have another date. It
  // follows the settings of whoever runs it, so the ones that matter are set here.
  const config = [...withoutFilters(root), "-c", "diff.autoRefreshIndex=true"];
  const options = [
    "--no-ext-diff",
    "--no-textconv",
    "--no-renames",
    "--no-relative",
    "--ignore-submodules=dirty",
  ];
  const compare = ["diff", "--name-only", "-z", ...options, start, "--"];
  const env = { CHECKUP_FALSE: "false", CHECKUP_EMPTY: "" };
  const paths = withIndexCopy(root, (index) =>
    git(root, [...config, ...compare], { ...env, GIT_INDEX_FILE: index }),
  );
  return new Set(paths.split("\0").filter(Boolean));
}

const LINE_ENDS = { "i/lf": "lf", "i/crlf": "crlf", "i/mixed": "mixed" };

// The files that git is asked about together with this one: the ones with the same ending,
// or the same name if there is none.
function groupOf(path) {
  const name = path.slice(path.lastIndexOf("/") + 1);
  if (!/^[\w.-]+$/.test(name)) return `:(literal)${path}`;
  return `:(glob)**/${name.replace(/^.+(?=\.)/, "*")}`;
}

// What else git knows about the paths. Each part is only asked for when a check
// needs it, because in large repositories it takes time.
export class GitFacts {
  #root;
  #lineEnds = new Map();
  #askedGroups = new Set();
  #ignored;
  // Every question starts git again, and thousands of links can lead to the same few files.
  #answers = new Map();

  constructor(root) {
    this.#root = root;
  }

  // The line ends that git stored: "lf", "crlf", "mixed" or null.
  lineEnds(path) {
    this.#askLineEnds(groupOf(path));
    return this.#lineEnds.get(path) ?? null;
  }

  // Git reads every file to answer, so it is asked only for one group.
  #askLineEnds(group) {
    if (this.#askedGroups.has(group)) return;
    this.#askedGroups.add(group);
    for (const record of git(this.#root, ["ls-files", "--eol", "-z", "--", group]).split("\0")) {
      const tab = record.indexOf("\t");
      if (tab > 0) this.#lineEnds.set(record.slice(tab + 1), LINE_ENDS[record.split(/\s/, 1)[0]] ?? null);
    }
  }

  // The tracked paths that a .gitignore excludes.
  ignored() {
    // Only the .gitignore files, not the settings or the system of whoever runs this.
    const rules = "--exclude-per-directory=.gitignore";
    this.#ignored ??= git(this.#root, ["-c", "core.ignoreCase=false", "ls-files", "--cached", "--ignored", rules, "-z"])
      .split("\0")
      .filter(Boolean);
    return this.#ignored;
  }

  // The rule that excludes each path, as a map from the path to { file, line, pattern }.
  ignoreRules(paths) {
    const found = new Map();
    const parts = this.#askRules(paths);
    for (let i = 0; i + 3 < parts.length; i += 4) {
      const [file, line, pattern, path] = parts.slice(i, i + 4);
      found.set(path, { file, line: Number(line), pattern });
    }
    return found;
  }

  #askRules(paths) {
    if (!paths.length) return [];
    const names = ["-c", "core.ignoreCase=false", "-c", "core.excludesFile="];
    const options = ["check-ignore", "--verbose", "--no-index", "-z", "--stdin"];
    try {
      return git(this.#root, [...names, ...options], {}, paths.map((path) => `${path}\0`).join("")).split("\0");
    } catch {
      // It gives up at a path under a link. Then the rules are not known.
      return [];
    }
  }

  // If a .gitignore excludes a path, tracked or not.
  ignores(path) {
    if (!this.#answers.has(path)) this.#answers.set(path, this.#isExcluded(path));
    return this.#answers.get(path);
  }

  #isExcluded(path) {
    try {
      git(this.#root, ["-c", "core.excludesFile=", "check-ignore", "--quiet", "--no-index", "--", path]);
      return true;
    } catch (error) {
      // 1 is "no". Anything else is "cannot tell", as for a path under a link.
      return error.status !== 1;
    }
  }

  // Where a symbolic link goes, or null if it is not known.
  target(path) {
    const full = join(this.#root, path);
    try {
      if (!isInside(this.#root, dirname(full))) return null;
      const stat = lstatSync(full);
      if (stat.isSymbolicLink()) return readlinkSync(full);
      // On Windows git can write links as files that hold the target.
      return stat.isFile() && stat.size < 4096 ? readFileSync(full, "utf8") : null;
    } catch {
      return null;
    }
  }
}
