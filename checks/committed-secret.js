import { SECRETS } from "../src/secret-helpers.js";

function check(file) {
  return SECRETS.filter(({ skip }) => !skip?.test(file.path)).flatMap(({ name, pattern, isReal }) =>
    [...file.text.matchAll(pattern)]
      .filter((match) => isReal(match[1] ?? match[0]))
      .map((match) => ({
        file: file.path,
        line: file.text.slice(0, match.index).split("\n").length,
        message: `This looks like ${name}.`,
        fix: "Revoke it first, because it stays in the git history. Then remove it and load it from the environment.",
      })),
  );
}

export default {
  id: "committed-secret",
  title: "Secret stored in the repository",
  severity: "error",
  files: ["**"],
  run: ({ files }) => files.flatMap(check),
};
