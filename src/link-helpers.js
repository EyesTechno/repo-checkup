// Helpers for checks about the links of Markdown files.
import { posix } from "node:path";
import { links } from "./markdown.js";

// The READMEs that GitHub shows on the page of a repository.
export const READMES = ["{,.github/,docs/}{README,Readme,readme}.md"];

const isElsewhere = (target) => /^([a-z][a-z0-9+.-]*:|\/\/|#|\?|$)/i.test(target);
const isTemplate = (target) => /[{}$<>]/.test(target);

export function decode(text) {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

// The path a link leads to from the top of the repository. Null if it leaves
// it, as ../../issues does to reach other pages on GitHub.
function resolve(from, target) {
  const path = decode(target.replace(/[?#].*$/s, ""));
  const full = path.startsWith("/") ? path.slice(1) : posix.join(posix.dirname(from), path);
  const clean = posix.normalize(full).replace(/\/$/, "");
  return clean.startsWith("..") ? null : clean;
}

// The links that lead to a path of the repository, as { target, line, path }.
export function localLinks(file) {
  return links(file.text)
    .filter(({ target }) => !isElsewhere(target) && !isTemplate(target))
    .map((link) => ({ ...link, path: resolve(file.path, link.target) }))
    .filter(({ path }) => path !== null && path !== ".");
}

// The findings for links to files that are not there.
export function brokenLinks(file, { has, paths }) {
  return localLinks(file)
    .filter(({ path }) => !has(path))
    .map(({ target, line, path }) => {
      const similar = paths.find((other) => other.toLowerCase() === path.toLowerCase());
      return {
        file: file.path,
        line,
        message: `The link to "${target}" leads to a file that is not in the repository.`,
        fix: similar
          ? `Write it as "${similar}": GitHub tells capital letters apart.`
          : "Correct the path, or add the file to git. If it is a website, start it with https://.",
      };
    });
}
