// Helpers for checks about the links of Markdown files.
import { posix } from "node:path";
import { links } from "./markdown.js";
import { folderOf, missingFolder, nameOf, resolveFrom } from "./path-helpers.js";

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

// VuePress and others use docs/README.md as the first page of a website, with
// settings between --- at the top. There /guide/ is a page of the website.
const isWebsite = ({ path, text }) => /^docs\//.test(path) && /^---\r?\n/.test(text);

// The links that lead to a path of the repository, as { target, line, path }.
export function localLinks(file) {
  const website = isWebsite(file);
  return links(file.text)
    .filter(({ target }) => !isElsewhere(target) && !isTemplate(target))
    .filter(({ target }) => !(website && target.startsWith("/")))
    .map((link) => ({ ...link, path: resolve(file.path, link.target) }))
    .filter(({ path }) => path !== null && path !== ".");
}

const EMAIL = /^[^\s@/]+@[^\s@/]+\.[a-z]+$/i;

// The path of a link as it is written, without the section and the "/" at its end.
const writtenPath = (target) => decode(target.replace(/[?#].*$/s, "")).replace(/\/$/, "");

// The path that a link has from a folder above the page, or undefined. People often write it from
// the top of the repository or of a package, so the closest folder is the best guess.
export function pathFromAbove(file, { target, path }, has) {
  const written = writtenPath(target);
  // With ./ or ../ it clearly starts in the folder of the page.
  if (/^\.{0,2}\//.test(written)) return undefined;
  const parts = file.path.split("/").slice(0, -1);
  const folders = parts.map((_, i) => parts.slice(0, parts.length - 1 - i));
  return folders.map((folder) => [...folder, written].join("/")).find((full) => full !== path && has(full));
}

// The path that a link has from the folder above the one of the page, or undefined. It exists for all the
// links of a page that somebody moved one folder down, and of pages that a script joins in that folder.
function pathFromNextFolder(file, { target }, has) {
  const folder = folderOf(file.path);
  const written = writtenPath(target);
  if (!folder || written.startsWith("/")) return undefined;
  const full = resolveFrom(folderOf(folder), written);
  return full && has(full) ? full : undefined;
}

// Many folders have one, so the same name does not mean that it is the same file.
const COMMON = /^(?:readme|index|license)\b/i;

// The only file with the name of the one that is not there, which often moved to another folder.
function movedTo(path, paths) {
  const same = COMMON.test(nameOf(path)) ? [] : paths.filter((other) => nameOf(other) === nameOf(path));
  return same.length === 1 ? same[0] : undefined;
}

// Such as LICENSE.md, guide.txt or NOTICE.
const withoutTextEnding = (path) => path.replace(/\.(?:md|markdown|txt|rst|adoc)$/i, "").toLowerCase();

// The only text with the same name and another ending, such as LICENSE.md for a link to LICENSE.
function withAnotherEnding(path, paths) {
  const same = paths.filter((other) => withoutTextEnding(other) === withoutTextEnding(path));
  return same.length === 1 ? same[0] : undefined;
}

// Such as (https://example.com), from a link written with ( and ) twice.
const IN_BRACKETS = /^\((https?:\/\/[^()]+)\)$/i;

// Such as www.example.fr or docs.example.com/start. Without the "www", only the endings that no file has.
const WEBSITE = /^(?:www\.[^/]+\.[a-z]+|(?:[a-z0-9-]+\.)+(?:com|org|net|io|dev|app))(?:\/|$)/i;

// What to do about a link to a path that is not there.
function advice(file, { target, path }, { has, ignores, paths }) {
  const from = (other) => posix.relative(posix.dirname(file.path), other);
  if (target.includes("](")) return "There is a link inside another one: leave only the address between ( and ).";
  const address = IN_BRACKETS.exec(target)?.[1];
  if (address) return `Write it as "${address}", without the ( and ) around it.`;
  if (WEBSITE.test(target)) return `If it is a website, write it as "https://${target}". If not, correct the path.`;
  if (EMAIL.test(target)) return `Write it as "mailto:${target}", so that it is an email address.`;
  const similar = paths.find((other) => other.toLowerCase() === path.toLowerCase());
  if (similar) return `Write it as "${from(similar)}": GitHub tells capital letters apart.`;
  const above = pathFromAbove(file, { target, path }, has);
  if (above) return `Write it as "${from(above)}": the path starts in the folder of this file.`;
  const next = pathFromNextFolder(file, { target }, has);
  if (next) return `Write it as "${from(next)}": the link is written for the folder above this one.`;
  const other = withAnotherEnding(path, paths);
  if (other) return `Write it as "${from(other)}", which is the name of the file here.`;
  // Often a file with passwords, such as .env, that must not be added.
  if (ignores(path)) return "A .gitignore excludes the file, so only you have it: write its name without a link.";
  const moved = movedTo(path, paths);
  if (moved) return `If it is the file that is now in "${moved}", write it as "${from(moved)}".`;
  return "Correct the path, or add the file to git. If it is a website, start it with https://.";
}

// The end of the message when several links lead to a path that is not there.
function aboutOthers(group, missing) {
  const others = group.length - 1;
  if (!others) return "";
  const links = others === 1 ? "1 more link leads" : `${others} more links lead`;
  const isFolder = group.some(({ path }) => path !== missing);
  return isFolder ? ` The folder "${missing}" is not there, and ${links} to it.` : ` ${links} to it.`;
}

const PICTURE = /\.(?:png|jpe?g|gif|svg|webp|avif)$/i;

// The links with the same cause are corrected together: the ones of a folder that are written for the one above,
// the pictures of a folder that was copied without them, and the same link in several pages, such as translations.
function causeOf(file, link, fix, { has }) {
  if (pathFromNextFolder(file, link, has)) return ["folder above", folderOf(file.path)];
  if (PICTURE.test(link.path)) return ["pictures", folderOf(file.path), fix];
  return ["same link", link.target, fix];
}

// The findings for links to files that are not there, with one for each missing file or folder.
// "counts" can leave some links out.
export function brokenLinks(file, context, counts = () => true) {
  const broken = localLinks(file).filter((link) => !context.has(link.path) && counts(link));
  const groups = Map.groupBy(broken, ({ path }) => missingFolder(path, context.has) ?? path);
  return [...groups].map(([missing, group]) => {
    const [link] = group;
    const problem = `The link to "${link.target}" leads to a file that is not in the repository.`;
    const fix = advice(file, link, context);
    return {
      file: file.path,
      line: link.line,
      message: problem + aboutOthers(group, missing),
      fix,
      cause: causeOf(file, link, fix, context),
    };
  });
}
