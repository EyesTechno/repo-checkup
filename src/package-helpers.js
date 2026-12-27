// Helpers for checks about package.json and the files next to it.

import { folderOf, isTest } from "./path-helpers.js";
import { isObject } from "./workflow.js";

export const PACKAGES = ["**/package.json"];

// The folders where npm and Bower install packages. Not "vendor" or "external": a project can have a package
// of its own there, such as the one for the people who sell in a shop.
const INSTALLED = /(^|\/)(node_modules|bower_components)\//;

// The package.json files that are valid, as { file, data, folder }. The ones made for tests
// and the ones of others are left out.
export function packages(files) {
  return files
    .filter((file) => !isTest(file.path) && !INSTALLED.test(file.path) && isObject(file.json.data))
    .map((file) => ({ file, data: file.json.data, folder: folderOf(file.path) }));
}

// The entries of an object whose values are texts. Empty for anything else.
export const textEntries = (value) =>
  isObject(value) ? Object.entries(value).filter(([, text]) => typeof text === "string") : [];

// The scripts of a package as [name, text]. People turn one off by writing "_" before its name, but others
// name so the parts of a script. Those are in the text of another one.
export function scriptsOf({ scripts }) {
  const all = textEntries(scripts);
  const isUsed = (name) =>
    all.some(([other, text]) => other !== name && text.split(/[\s"'&|;()]+/).includes(name));
  return all.filter(([name]) => !name.startsWith("_") || isUsed(name));
}

const COMPARATOR = /^(\^|~|>=|<=|>|<|=)?v?(\d+|[xX*])(?:\.(\d+|[xX*]))?(?:\.(\d+|[xX*]))?$/;

const compare = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

function compares(version, text) {
  const match = COMPARATOR.exec(text);
  if (!match) return null;
  const [, sign = "", ...raw] = match;
  const known = raw.findIndex((part) => !/^\d+$/.test(part ?? ""));
  const size = known < 0 ? 3 : known;
  const from = raw.map((part, i) => (i < size ? Number(part) : 0));
  if (size === 0) return sign === "" ? true : null;

  // The first version that is too high, if the part at `index` cannot change.
  const next = (index) => from.map((part, i) => (i < index ? part : i === index ? part + 1 : 0));
  const between = (index) => compare(version, from) >= 0 && compare(version, next(index)) < 0;
  if (sign === "" || sign === "=") return between(size - 1);
  if (sign === "~") return between(Math.min(size - 1, 1));
  if (sign === "^") {
    const first = from.slice(0, size).findIndex((part) => part > 0);
    return between(first < 0 ? size - 1 : first);
  }
  if (sign === ">=") return compare(version, from) >= 0;
  if (sign === "<" && size === 3) return compare(version, from) < 0;
  if (size < 3) return null;
  return sign === ">" ? compare(version, from) > 0 : compare(version, from) <= 0;
}

// If a version is inside an npm range. Null when it is not clear, as for tags,
// addresses and versions such as 1.0.0-beta.
export function satisfies(version, range) {
  if (version === range) return true;
  const parts = /^(\d+)\.(\d+)\.(\d+)$/.exec(version)?.slice(1).map(Number);
  if (!parts) return null;
  const results = range.split("||").map((option) => {
    const all = option
      .trim()
      .replace(/([<>=~^])\s+/g, "$1")
      .split(/\s+/)
      .map((text) => (text === "" ? true : compares(parts, text)));
    return all.includes(null) ? null : all.every(Boolean);
  });
  if (results.includes(true)) return true;
  return results.includes(null) ? null : false;
}
