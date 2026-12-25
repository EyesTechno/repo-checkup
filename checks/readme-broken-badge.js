import { posix } from "node:path";
import { decode, READMES } from "../src/link-helpers.js";
import { links } from "../src/markdown.js";
import { ownRepository } from "../src/repository-helpers.js";
import { WORKFLOWS } from "../src/workflow.js";

const OWN = String.raw`(?:https?:\/\/github\.com\/([\w.-]+\/[\w.-]+)|(?:\.\.\/)+)\/?`;
const BY_FILE = [
  new RegExp(String.raw`^${OWN}actions\/workflows\/([^/?#]+\.ya?ml)(?:\/badge\.svg)?(?:[?#]|$)`, "i"),
  /^https?:\/\/img\.shields\.io\/github\/actions\/workflow\/status\/([\w.-]+\/[\w.-]+)\/([^/?#]+\.ya?ml)(?:[/?#]|$)/i,
];
const BY_NAME = new RegExp(String.raw`^${OWN}workflows\/([^/?#]+)\/badge\.svg`, "i");
// https://github.com/badges/shields/issues/8671
const RETIRED = /^https?:\/\/img\.shields\.io\/github\/workflow\/status\//i;

function problem(target, own, files) {
  if (/[{}$<>]/.test(target)) return null;
  if (RETIRED.test(target)) {
    return {
      message: "Shields.io no longer has this address for the badge of a workflow, so it shows an error.",
      fix: "Use https://img.shields.io/github/actions/workflow/status/owner/name/file.yml?branch=main.",
    };
  }
  // A relative link always leads to this repository.
  const isOwn = (match) => match && (match[1]?.toLowerCase() ?? own ?? "") === (own ?? "");

  const byFile = BY_FILE.map((url) => url.exec(target)).find(isOwn);
  if (byFile) {
    const name = decode(byFile[2]);
    if (files.some(({ path }) => posix.basename(path) === name)) return null;
    return {
      message: `There is no workflow called ${name} in .github/workflows, so this badge or link does not work.`,
      fix: "Write the name of a workflow file that exists, or remove it.",
    };
  }

  const byName = BY_NAME.exec(target);
  if (!isOwn(byName)) return null;
  const name = decode(byName[2]);
  // Without a name, GitHub uses the path of the file.
  if (files.some(({ path, yaml }) => String(yaml.data?.name ?? path) === name || !yaml.data)) return null;
  return {
    message: `No workflow has the name "${name}", so this badge does not work.`,
    fix: "Use the address with the file: https://github.com/owner/name/actions/workflows/file.yml/badge.svg.",
  };
}

export default {
  id: "readme-broken-badge",
  title: "README badge of a workflow that does not exist",
  severity: "warning",
  files: [...READMES, ...WORKFLOWS],
  run(context) {
    const own = ownRepository(context);
    const workflows = context.files.filter(({ path }) => path.startsWith(".github/workflows/"));
    return context.files
      .filter((file) => !workflows.includes(file))
      .flatMap((file) => {
        const seen = new Set();
        return links(file.text).flatMap(({ target, line }) => {
          const found = problem(target, own, workflows);
          // A badge is often an image inside a link to the same workflow.
          if (!found || seen.has(line + found.message)) return [];
          seen.add(line + found.message);
          return [{ file: file.path, line, ...found }];
        });
      });
  },
};
