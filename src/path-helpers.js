// Helpers for checks about the paths of files.

// "t" is the one of Perl.
const FOLDERS =
  /(^|\/)(__\w+__|t|tests?([_-][\w-]+)?|specs?|e2e|fixtures?|testdata|testing|mocks?|snapshots?)\//i;
const FILES = /[._-](test|spec)\.\w+$/i;

// Files made for tests are often broken on purpose.
export const isTest = (path) => FOLDERS.test(path) || FILES.test(path);

const VENDORED =
  /(^|\/)(vendor|vendored|third[_-]?party|3rd[_-]?party|externals?|extern|deps?|bower_components|node_modules)\//i;

// Code of others, copied into the repository. Its owners correct it, not the people of this repository.
export const isVendored = (path) => VENDORED.test(path);

// If a path is in a folder of somebody's computer, such as /home/ana/ or C:\. Others, such as /app,
// can be on purpose, because they exist in the container where the project is built.
export const isPersonal = (path) => /^(\/(Users|home)\/|[A-Za-z]:[\\/])/.test(path);

// The folder of a path: "" for the top of the repository.
export const folderOf = (path) => path.slice(0, Math.max(path.lastIndexOf("/"), 0));

export const nameOf = (path) => path.slice(path.lastIndexOf("/") + 1);

// The first folder of a path that is not there, or undefined if only the file is missing.
export function missingFolder(path, has) {
  const parts = path.split("/");
  const folders = parts.slice(1).map((_, i) => parts.slice(0, i + 1).join("/"));
  return folders.find((folder) => !has(folder));
}

// Joins a path to the folder it starts from. Null if it leaves the repository.
export function resolveFrom(folder, target) {
  const parts = folder ? folder.split("/") : [];
  for (const part of target.split("/")) {
    if (part === "" || part === ".") continue;
    if (part !== "..") parts.push(part);
    else if (parts.length) parts.pop();
    else return null;
  }
  return parts.join("/");
}
