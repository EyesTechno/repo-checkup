const COMMENT = /repo-checkup-ignore:\s*([a-z0-9-]+(?:\s*,\s*[a-z0-9-]+)*)/;
const ONLY_COMMENT = /^\s*(#|\/\/|\/\*|\*|<!--|;|--)/;
// The start of a comment has to come first, so that texts in code do not count.
const WRITTEN = /(?:^|\s)(?:#|\/\/|\/\*|\*|<!--|;|--)\s*repo-checkup-ignore:/;

const ids = (line) => COMMENT.exec(line ?? "")?.[1].split(/\s*,\s*/) ?? [];

// The line of the comment that ignores a check: the same line, or the one above
// if there is only a comment there. Undefined if there is none.
export function ignoredBy(lines, line, id) {
  if (!line) return undefined;
  if (ids(lines[line - 1]).includes(id)) return line;
  const above = lines[line - 2] ?? "";
  return ONLY_COMMENT.test(above) && ids(above).includes(id) ? line - 1 : undefined;
}

// Every ignore comment of a file, as { id, line }.
export function ignoreComments({ text, lines }) {
  if (!text.includes("repo-checkup-ignore:")) return [];
  return lines.flatMap((text, i) => (WRITTEN.test(text) ? ids(text).map((id) => ({ id, line: i + 1 })) : []));
}
