import { docsUrl } from "../checks.js";

// GitHub does not show a summary over 1 MB.
const MAX_ROWS = 500;
const NAMES = { error: "Error", warning: "Warning", note: "Note" };

// File names come from the repository, so nothing in them can count as Markdown.
const escape = (text) =>
  text.replace(/[\r\n]+/g, " ").replace(/[^\p{L}\p{N} ,'"/=;-]/gu, (char) => `&#${char.codePointAt(0)};`);

// A Markdown table for the summary of a job in GitHub Actions.
export function summary({ findings, checks }) {
  const title = "### repo-checkup\n";
  if (!findings.length) return `${title}\nNo problems found, checks run: ${checks.length}.\n`;
  const rows = findings.slice(0, MAX_ROWS).map((finding) => {
    const { check, severity, file, line, message, fix } = finding;
    const place = `${escape(file)}${line ? `:${line}` : ""}`;
    return `| ${NAMES[severity]} | ${place} | ${escape(message)} ${escape(fix)} [${check}](${docsUrl(check)}) |`;
  });
  const left = findings.length - rows.length;
  return [
    title,
    `Problems found: ${findings.length}.`,
    "",
    "| Level | Place | What is wrong and how to fix it |",
    "| --- | --- | --- |",
    ...rows,
    ...(left ? ["", `The log has ${left} more.`] : []),
    "",
  ].join("\n");
}
