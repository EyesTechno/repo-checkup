import { matcher } from "./glob.js";
import { parseJson, parseYaml } from "./yaml.js";

class RepoFile {
  #read;
  #content;
  #yaml;
  #json;

  constructor(path, read) {
    this.path = path;
    this.#read = read;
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
    return this.text.split(/\r?\n/);
  }

  get yaml() {
    return (this.#yaml ??= parseYaml(this.text));
  }

  get json() {
    return (this.#json ??= parseJson(this.text));
  }
}

// What a check can see. `entries` are { path, kind } with kind 'file',
// 'symlink' or 'submodule'; `read` returns the text of a path, or null.
export function createContext(entries, read) {
  const paths = entries.map((entry) => entry.path);
  const files = new Map();
  const known = new Set();
  const opaque = new Set();

  for (const { path, kind } of entries) {
    if (kind === "file") files.set(path, new RepoFile(path, read));
    else opaque.add(path);
    for (let end = path.length; end > 0; end = path.lastIndexOf("/", end - 1)) known.add(path.slice(0, end));
  }

  const parents = (path) => path.split("/").map((_, i, parts) => parts.slice(0, i + 1).join("/"));

  return {
    // Every tracked path, links and submodules included.
    paths,
    // A tracked regular file, or undefined.
    file: (path) => files.get(path),
    // If a file or folder is tracked. True for anything under a link or a
    // submodule, because its contents are not known.
    has: (path) => known.has(path) || parents(path).some((parent) => opaque.has(parent)),
    // The same context, with `files` limited to the ones a check cares about.
    only(globs) {
      const matches = matcher(globs);
      const selected = [...files.values()].filter(
        (file) => matches(file.path) && !/(^|\/)node_modules\//.test(file.path),
      );
      return { ...this, files: selected };
    },
  };
}
