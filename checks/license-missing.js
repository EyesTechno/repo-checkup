import { licensePaths } from "../src/license-helpers.js";

const MANIFESTS = ["package.json", "Cargo.toml", "pyproject.toml"];

// The license a manifest names, as { name, line }.
function named(file) {
  if (file.path === "package.json") {
    const { data, line } = file.json;
    // Not published, so the name is often just what npm init wrote.
    if (data?.private === true || typeof data?.license !== "string") return null;
    return { name: data.license, line: line(["license"]) };
  }
  const i = file.lines.findIndex((text) => /^license\s*=\s*"/.test(text));
  return i < 0 ? null : { name: /"([^"]*)"/.exec(file.lines[i])?.[1], line: i + 1 };
}

export default {
  id: "license-missing",
  title: "License that is named but not in the repository",
  severity: "warning",
  files: MANIFESTS,
  run({ files, has, paths }) {
    if (licensePaths(paths).length || has("LICENSES")) return [];
    return files.flatMap((file) => {
      const license = named(file);
      // An id such as MIT or "MIT OR Apache-2.0", not UNLICENSED or SEE LICENSE IN.
      if (!license || !/^\(?[A-Z][\w.+-]*(?: (?:OR|AND) [A-Z][\w.+-]*)*\)?$/i.test(license.name)) return [];
      if (license.name === "UNLICENSED") return [];
      return [
        {
          file: file.path,
          line: license.line,
          message: `The license is ${license.name}, but its text is not in the repository, so GitHub does not show it.`,
          fix: "Add the text in a file called LICENSE, in the main folder. https://choosealicense.com has it.",
        },
      ];
    });
  },
};
