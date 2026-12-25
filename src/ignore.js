const COMMENT = /repo-checkup-ignore:\s*([a-z0-9-]+(?:\s*,\s*[a-z0-9-]+)*)/;
const ONLY_COMMENT = /^\s*(#|\/\/|\/\*|\*|<!--|;|--)/;

const ids = (line) => COMMENT.exec(line ?? "")?.[1].split(/\s*,\s*/) ?? [];

// If a comment on the same line, or alone on the line above, ignores the check.
export function isIgnored(lines, line, id) {
  if (!line) return false;
  const above = lines[line - 2] ?? "";
  return ids(lines[line - 1]).includes(id) || (ONLY_COMMENT.test(above) && ids(above).includes(id));
}
