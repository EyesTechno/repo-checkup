const LEVELS = { error: "error", warning: "warning", note: "notice" };

const escapeData = (text) => text.replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
const escapeProperty = (text) => escapeData(text).replace(/:/g, "%3A").replace(/,/g, "%2C");

// https://github.com/actions/toolkit/blob/main/docs/problem-matchers.md#limitations
const SHOWN = 10;

function limitNote(findings) {
  const count = (level) => findings.filter(({ severity }) => severity === level).length;
  const hidden = Object.keys(LEVELS).reduce((sum, level) => sum + Math.max(count(level) - SHOWN, 0), 0);
  if (!hidden) return "";
  return `GitHub shows ${SHOWN} annotations of each level for a step, so ${hidden} of these are only in this log.\n`;
}

// Workflow commands, which GitHub Actions shows as annotations.
export function github({ findings, checks }) {
  if (!findings.length) return `No problems found, checks run: ${checks.length}.\n`;
  const commands = findings.map(({ severity, file, line, check, message, fix }) => {
    const place = `file=${escapeProperty(file)}${line ? `,line=${line}` : ""},title=${check}`;
    return `::${LEVELS[severity]} ${place}::${escapeData(`${message}\nFix: ${fix}`)}\n`;
  });
  return commands.join("") + limitNote(findings);
}
