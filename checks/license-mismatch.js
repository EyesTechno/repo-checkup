import { licensePaths, licensesIn } from "../src/license-helpers.js";

const KNOWN =
  /^(MIT|ISC|BSD-[23]-Clause|Apache-2\.0|MPL-2\.0|Unlicense|(?:[AL]?GPL)-\d\.\d)(?:-only|-or-later|\+)?$/;

export default {
  id: "license-mismatch",
  title: "License file that does not match package.json",
  severity: "warning",
  files: ["package.json"],
  run({ files, file, paths }) {
    const licenses = licensePaths(paths);
    // With several files, one can be for only a part of the code.
    if (!files.length || licenses.length !== 1) return [];
    const [manifest] = files;
    const named = KNOWN.exec(manifest.json.data?.license)?.[1];
    const found = licensesIn(file(licenses[0])?.text ?? "");
    if (!named || found.length !== 1 || found[0] === named) return [];
    return [
      {
        file: manifest.path,
        line: manifest.json.line(["license"]),
        message: `package.json says the license is ${named}, but ${licenses[0]} has the text of ${found[0]}.`,
        fix: "Decide which one is right and change the other.",
      },
    ];
  },
};
