import { licensePaths, licensesIn } from "../src/license-helpers.js";

const GAP =
  /[[<{](?:year|yyyy|fullname|full name|name|owner|author|organi[sz]ation|copyright (?:holders?|owner)|name of (?:copyright owner|author))[\]>}]/gi;

// MIT, ISC and BSD have the name above the text. In Apache and GPL these words
// are part of the license, as an example of how to use it.
const FILLED = /^(?:MIT|ISC|BSD-.*)$/;

function check(path, file) {
  return file.lines.flatMap((line, i) => {
    const gaps = /^\W*copyright\b/i.test(line) ? line.match(GAP) : null;
    if (!gaps) return [];
    const below = file.lines.slice(i, i + 8).join("\n");
    if (!licensesIn(below).some((id) => FILLED.test(id))) return [];
    return [
      {
        file: path,
        line: i + 1,
        message: `The license still has ${gaps.join(" and ")} from the template, so it does not say whose the code is.`,
        fix: "Write the year and the name of the owner.",
      },
    ];
  });
}

export default {
  id: "license-placeholder",
  title: "License without the year or the name",
  severity: "warning",
  files: ["*"],
  run: ({ paths, file }) =>
    licensePaths(paths).flatMap((path) => (file(path) ? check(path, file(path)) : [])),
};
