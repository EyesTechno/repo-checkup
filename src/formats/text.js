const COLORS = { error: 31, warning: 33, note: 36 };

// File names come from the repository and could hold terminal codes.
const clean = (text) => text.replace(/[\u0000-\u001f\u007f-\u009f]/g, "?");

const amount = (count, noun) => `${count} ${noun}${count === 1 ? "" : "s"}`;

export function text({ findings, checks, files, color }) {
  const paint = (code, value) => (color ? `\u001b[${code}m${value}\u001b[0m` : value);
  const ran = `${amount(checks.length, "check")} run on ${amount(files, "tracked file")}`;
  if (!findings.length) return `No problems found, ${ran}.\n`;

  const blocks = findings.map(({ severity, file, line, check, message, fix }) =>
    [
      `${paint(COLORS[severity], severity)} ${clean(file)}${line ? `:${line}` : ""} ${paint(2, check)}`,
      `  ${clean(message)}`,
      `  Fix: ${clean(fix)}`,
    ].join("\n"),
  );
  const count = (level) => findings.filter(({ severity }) => severity === level).length;
  const total = ["error", "warning", "note"]
    .filter(count)
    .map((level) => amount(count(level), level))
    .join(", ");
  const more = `To know more about one, use its name: --explain ${findings[0].check}`;
  return `${blocks.join("\n\n")}\n\n${total}, ${ran}.\n${more}\n`;
}
