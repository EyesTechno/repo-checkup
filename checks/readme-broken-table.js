import { READMES } from "../src/link-helpers.js";
import { withoutBlocks } from "../src/markdown.js";

const SEPARATOR = /^\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?$/;

// The number of columns of a row. A \| does not separate, but one in code does.
function columns(row) {
  const inside = row.replace(/^\|/, "").replace(/(?<!\\)\|$/, "");
  return inside.split(/(?<!\\)\|/).length;
}

const hasBar = (row) => /(?<!\\)\|/.test(row);

function check(file) {
  const rows = withoutBlocks(file.text)
    .split("\n")
    .map((line) => line.replace(/^[\s>]+/, "").trimEnd());
  const findings = [];
  let inTable = false;

  rows.forEach((row, i) => {
    // The table can be inside a list.
    const header = (rows[i - 1] ?? "").replace(/^(?:[-*+]|\d+[.)])\s+/, "");
    if (!row) inTable = false;
    if (inTable || !SEPARATOR.test(row) || !hasBar(row) || !hasBar(header)) return;
    inTable = true;
    const [above, below] = [columns(header), columns(row)];
    if (above === below) return;
    findings.push({
      file: file.path,
      line: i + 1,
      message:
        `The first row has ${above} columns and this line has ${below}, ` +
        "so GitHub shows the table as plain text.",
      fix: "Give both the same number of columns. To write a | inside a cell, use \\|, also in code.",
    });
  });
  return findings;
}

export default {
  id: "readme-broken-table",
  title: "README table that does not show as a table",
  severity: "warning",
  files: READMES,
  run: ({ files }) => files.flatMap(check),
};
