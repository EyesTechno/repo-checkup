// Helpers for checks about CODEOWNERS.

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

const escape = (text) => text.replace(/[\\^$.|+()[\]{}]/g, "\\$&");

// A regular expression for the paths a pattern covers. The rules are those of
// .gitignore, but docs/* does not cover the folders inside docs.
export function patternToRegExp(pattern) {
  const anchored = pattern.replace(/\/$/, "").includes("/");
  const parts = pattern
    .replace(/^\//, "")
    .replace(/\\(.)/g, "$1")
    .split(/(\*\*\/|\/\*\*$|\*+|\?)/)
    .map((part) => {
      if (part === "**/") return "(?:.*/)?";
      if (part === "/**") return "/.*";
      if (part.startsWith("*")) return "[^/]*";
      return part === "?" ? "[^/]" : escape(part);
    })
    .join("");
  const ending = pattern.endsWith("/") ? ".*" : /\/\*$/.test(pattern) ? "" : "(?:/.*)?";
  return new RegExp(`^${anchored ? "" : "(?:.*/)?"}${parts}${ending}$`, "s");
}
