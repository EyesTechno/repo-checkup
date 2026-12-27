import { licensePaths, licensesIn } from "../src/license-helpers.js";

// What the templates have between brackets, such as [year], <name of author> or {copyright holders}.
const GAPS = [
  "year|yyyy",
  "fullname|full name|name|owner|author|organi[sz]ation",
  "copyright (?:holders?|owner)",
  "name of (?:copyright owner|author)",
];
const GAP = new RegExp(`[[<{](?:${GAPS.join("|")})[\\]>}]`, "gi");

// MIT, ISC and BSD have the name above the text. In Apache and GPL these words
// are part of the license, as an example of how to use it.
const FILLED = /^(?:MIT|ISC|BSD-.*)$/;

// Such as "Copyright (c) 2026 Ada". Below it, a file can have the licenses of libraries, as their owners wrote them.
const isSigned = (line) => /^\W*copyright\b.*\d{4}/i.test(line) && !line.match(GAP);

function check(path, file) {
  const signed = file.lines.findIndex(isSigned);
  return file.lines.flatMap((line, i) => {
    const gaps = /^\W*copyright\b/i.test(line) ? line.match(GAP) : null;
    if (!gaps || (signed >= 0 && signed < i)) return [];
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
