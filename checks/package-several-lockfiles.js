import { folderOf, isTest, nameOf } from "../src/path-helpers.js";

const MANAGERS = {
  "package-lock.json": "npm",
  "npm-shrinkwrap.json": "npm",
  "yarn.lock": "Yarn",
  "pnpm-lock.yaml": "pnpm",
  "bun.lock": "Bun",
  "bun.lockb": "Bun",
};

function run({ paths }) {
  const locks = paths.filter((path) => Object.hasOwn(MANAGERS, nameOf(path)) && !isTest(path));
  return [...Map.groupBy(locks, folderOf).values()].flatMap((group) => {
    const managers = [...new Set(group.map((path) => MANAGERS[nameOf(path)]))];
    // Bun can write a yarn.lock next to its own, for other tools.
    if (managers.length < 2 || managers.every((name) => name === "Bun" || name === "Yarn")) return [];
    return {
      file: group[0],
      message: `This folder has lockfiles of ${managers.join(" and ")}, so not everybody installs the same versions.`,
      fix: `Keep the one of the package manager you use, and remove the others (${group.map(nameOf).join(", ")}).`,
    };
  });
}

export default {
  id: "package-several-lockfiles",
  title: "Lockfiles of several package managers",
  severity: "warning",
  files: ["**"],
  run,
};
