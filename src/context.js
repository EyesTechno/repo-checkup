import { matcher } from "./glob.js";
import { parseJson, parseYaml } from "./yaml.js";

class RepoFile {
  #read;
  #content;
  #lines;
  #yaml;
  #json;
  #facts;

  constructor({ path, executable = false }, read, facts) {
    this.path = path;
    // If git marks it as a program.
    this.executable = executable;
    this.#read = read;
    this.#facts = facts;
  }

  #load() {
    return (this.#content ??= { text: this.#read(this.path) });
  }

  // False for files that are binary, too large, deleted or outside the repository.
  get readable() {
    return this.#load().text !== null;
  }

  // Empty when the file is not readable.
  get text() {
    return this.#load().text ?? "";
  }

  get lines() {
    return (this.#lines ??= this.text.split(/\r?\n/));
  }

  // The line ends that git stored, which can differ from the ones on disk: "lf",
  // "crlf", "mixed", or null if there are none or it is binary.
  get lineEnds() {
    return this.#facts.lineEnds(this.path);
  }

  get yaml() {
    return (this.#yaml ??= parseYaml(this.text));
  }

  get json() {
    return (this.#json ??= parseJson(this.text));
  }
}

const NO_FACTS = {
  lineEnds: () => null,
  ignored: () => [],
  ignoreRules: () => new Map(),
  ignores: () => false,
  target: () => null,
};
const inModules = (path) => /(^|\/)node_modules\//.test(path);

const pathsOfKind = (entries, wanted) =>
  entries.filter(({ path, kind }) => kind === wanted && !inModules(path)).map(({ path }) => path);

// The paths and the folders that they are in.
function withFolders(paths) {
  const all = new Set();
  for (const path of paths) {
    for (let end = path.length; end > 0; end = path.lastIndexOf("/", end - 1)) all.add(path.slice(0, end));
  }
  return all;
}

// The function that says if a path is a link or a submodule, or is under one.
function opaqueTest(entries) {
  const opaque = new Set(entries.filter(({ kind }) => kind !== "file").map(({ path }) => path));
  const longest = [...opaque].reduce((most, path) => Math.max(most, path.length), 0);
  return (path) => {
    for (let end = path.indexOf("/"); end >= 0 && end <= longest; end = path.indexOf("/", end + 1)) {
      if (opaque.has(path.slice(0, end))) return true;
    }
    return opaque.has(path);
  };
}

// What a check can see. `entries` are { path, kind, executable } with kind
// 'file', 'symlink' or 'submodule'; `read` returns the text of a path, or null;
// `facts` are the GitFacts of git.js.
export function createContext(entries, read, facts = NO_FACTS) {
  const paths = entries.map(({ path }) => path);
  const regular = entries.filter(({ kind }) => kind === "file");
  const files = new Map(regular.map((entry) => [entry.path, new RepoFile(entry, read, facts)]));
  const known = withFolders(paths);
  const isOpaque = opaqueTest(entries);
  return {
    // Every tracked path, links and submodules included.
    paths,
    // A tracked regular file, or undefined.
    file: (path) => files.get(path),
    // If a file or folder is tracked. True for anything under a link or a
    // submodule, because its contents are not known.
    has: (path) => known.has(path) || isOpaque(path),
    // The symbolic links, as { path, target }. The target is null if unknown.
    get links() {
      return pathsOfKind(entries, "symlink").map((path) => ({ path, target: facts.target(path) }));
    },
    // The paths of the submodules.
    get submodules() {
      return pathsOfKind(entries, "submodule");
    },
    // The tracked paths that a .gitignore excludes.
    get ignored() {
      return facts.ignored();
    },
    // The rule that excludes each of those paths, as a map from the path to
    // { file, line, pattern }. A path is not there if its rule is not known.
    ignoreRules: (some) => facts.ignoreRules(some),
    // If a .gitignore excludes a path, tracked or not. True when in doubt.
    ignores: (path) => facts.ignores(path),
    // The same context, with `files` limited to the ones a check cares about.
    only(globs) {
      const matches = matcher(globs);
      const selected = [...files.values()].filter(({ path }) => matches(path) && !inModules(path));
      // Not a copy, which would ask git for everything at once.
      return Object.create(this, { files: { value: selected, enumerable: true } });
    },
  };
}
