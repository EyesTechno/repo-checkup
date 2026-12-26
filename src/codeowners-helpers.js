// Helpers for checks about CODEOWNERS.
import { compile, FOLDERS, NAME, ONE, PATH } from "./glob.js";

// The places where GitHub looks for the file, in order. It uses the first one.
export const PLACES = [".github/CODEOWNERS", "CODEOWNERS", "docs/CODEOWNERS"];

// The rules of the file, as { pattern, owners, line }.
export function rules(file) {
  return file.lines.flatMap((text, i) => {
    const [pattern, ...rest] = text.trim().match(/(?:\\.|\S)+/g) ?? [];
    if (!pattern || pattern.startsWith("#")) return [];
    const comment = rest.findIndex((word) => word.startsWith("#"));
    return [{ pattern, owners: comment < 0 ? rest : rest.slice(0, comment), line: i + 1 }];
  });
}

// A function that says if a pattern covers a path. The rules are those of
// .gitignore, but docs/* does not cover the folders inside docs.
export function covers(pattern) {
  const anchored = pattern.replace(/\/$/, "").includes("/");
  const parts = [];
  for (const [part] of pattern.replace(/^\//, "").matchAll(/(?:\*\*\/)+|\/\*\*$|\*+|\?|\\.|[^]/g)) {
    if (part.startsWith("**/")) parts.push(FOLDERS);
    else if (part === "/**") parts.push("/", PATH);
    else if (part.startsWith("*")) parts.push(NAME);
    else if (part === "?") parts.push(ONE);
    else parts.push(part.length > 1 ? part[1] : part);
  }
  const start = anchored ? [] : [FOLDERS];
  const itself = compile([...start, ...parts]);
  if (pattern.endsWith("/")) return compile([...start, ...parts, PATH]);
  if (/\/\*$/.test(pattern)) return itself;
  const inside = compile([...start, ...parts, "/", PATH]);
  return (path) => itself(path) || inside(path);
}
