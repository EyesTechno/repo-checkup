import { folderOf, isTest, resolveFrom } from "../src/path-helpers.js";

// Links to places such as /etc or /dev/null can be there on purpose.
const PERSONAL = /^(\/(Users|home)\/|[A-Za-z]:[\\/])/;

function problem({ path, target }, { has, ignores }) {
  if (PERSONAL.test(target)) {
    return {
      message: "This link leads to a folder of someone's computer, so it is broken for everybody else.",
      fix: "Link to a file of the repository with a relative path, or remove the link.",
      cause: "computer",
    };
  }
  // Made by writing the target with "echo" instead of making a link.
  if (/[\r\n]$/.test(target)) {
    return {
      message: "The target of this link ends with a new line, which counts as part of the name, so it is broken.",
      fix: 'Delete it and make it again with "ln -s".',
      cause: "new line",
    };
  }
  if (target.startsWith("/")) return null;

  const full = resolveFrom(folderOf(path), target);
  if (full === null) {
    return {
      message: `This link leads to "${target}", which is outside the repository.`,
      fix: "Copy the file into the repository, or remove the link.",
      cause: "outside",
    };
  }
  if (full === "" || has(full) || ignores(full)) return null;
  return {
    message: `This link leads to "${target}", which is not in the repository.`,
    fix: "Correct the target, add the file to git, or remove the link.",
  };
}

export default {
  id: "git-broken-link",
  title: "Symbolic link that leads nowhere",
  severity: "warning",
  files: ["**"],
  run: (context) =>
    context.links
      .filter(({ path, target }) => target && !isTest(path))
      .map((link) => ({ file: link.path, ...problem(link, context) }))
      .filter(({ message }) => message),
};
