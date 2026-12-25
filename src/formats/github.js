const LEVELS = { error: "error", warning: "warning", note: "notice" };

const escapeData = (text) => text.replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
const escapeProperty = (text) => escapeData(text).replace(/:/g, "%3A").replace(/,/g, "%2C");

// Workflow commands, which GitHub Actions shows as annotations.
export function github({ findings, checks }) {
  if (!findings.length) return `No problems found, checks run: ${checks.length}.\n`;
  return findings
    .map(({ severity, file, line, check, message, fix }) => {
      const place = `file=${escapeProperty(file)}${line ? `,line=${line}` : ""},title=${check}`;
      return `::${LEVELS[severity]} ${place}::${escapeData(`${message}\nFix: ${fix}`)}\n`;
    })
    .join("");
}
