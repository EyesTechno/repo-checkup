import { posix } from "node:path";
import { decode, READMES } from "../src/link-helpers.js";
import { links } from "../src/markdown.js";
import { ownRepository } from "../src/repository-helpers.js";

// Only the usual names of the main branch: others can have other files.
const URLS = [
  /^https?:\/\/(?:www\.)?github\.com\/([\w.-]+\/[\w.-]+)\/(?:blob|tree|raw)\/(?:main|master|HEAD)\/([^?#]+)/i,
  /^https?:\/\/raw\.githubusercontent\.com\/([\w.-]+\/[\w.-]+)\/(?:refs\/heads\/)?(?:main|master|HEAD)\/([^?#]+)/i,
];

function pathIn(target, own) {
  const match = URLS.map((url) => url.exec(target)).find(Boolean);
  if (match?.[1].toLowerCase() !== own || /[{}$<>]/.test(target)) return null;
  return posix.normalize(decode(match[2])).replace(/\/$/, "");
}

export default {
  id: "readme-broken-own-link",
  title: "README link to a page of this repository that does not exist",
  severity: "warning",
  files: READMES,
  run(context) {
    const own = ownRepository(context);
    if (!own) return [];
    return context.files.flatMap((file) =>
      links(file.text)
        .map((link) => ({ ...link, path: pathIn(link.target, own) }))
        .filter(({ path }) => path && path !== "." && !context.has(path))
        .map(({ line, path }) => ({
          file: file.path,
          line,
          message: `This link leads to "${path}" on GitHub, a file that is not in the repository.`,
          fix: "Correct the path. A relative link, without https://github.com, also works in forks and copies.",
        })),
    );
  },
};
