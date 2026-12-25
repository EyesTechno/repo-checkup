import { PACKAGES, packages, textEntries } from "../src/package-helpers.js";

const RUN = /(?:^|[\s;&|"'(])(npm|pnpm) run(?:-script)?(?: (?:-s|--silent))* ([\w:.-]+)(?=$|[\s;&|"')])([^;&|"']*)/g;
// The script can run in another folder, or it does not matter if it is missing.
const ELSEWHERE = /(^|[\s;&|"'(])(cd|pushd|docker|ssh|lerna|nx|turbo|exec|foreach)\s/;
const OPTIONS = /(^|\s)(-w|-C|-r|-F|--(workspaces?|prefix|if-present|recursive|filter|dir)\b)/;
// npm has these even if nobody defines them.
const BUILT_IN = ["env", "start", "restart", "stop"];

const isMissing = ({ wanted, options }, names) =>
  !names.has(wanted) && !wanted.startsWith("-") && !BUILT_IN.includes(wanted) && !OPTIONS.test(options);

function check({ file, data }) {
  const scripts = textEntries(data.scripts);
  const names = new Set(scripts.map(([name]) => name));
  return scripts
    .filter(([, script]) => !ELSEWHERE.test(script))
    .flatMap(([name, script]) =>
      [...script.matchAll(RUN)]
        .map(([, manager, wanted, rest]) => ({ manager, wanted, options: rest.split(" -- ")[0] }))
        .filter((call) => isMissing(call, names))
        .map(({ manager, wanted }) => ({
          file: file.path,
          line: file.json.line(["scripts", name]),
          message: `The script "${name}" runs "${manager} run ${wanted}", but there is no script called "${wanted}".`,
          fix: `Correct the name, or add "${wanted}" to "scripts".`,
        })),
    );
}

export default {
  id: "package-unknown-script",
  title: "Script that runs another one that does not exist",
  severity: "error",
  files: PACKAGES,
  run: ({ files }) => packages(files).flatMap(check),
};
