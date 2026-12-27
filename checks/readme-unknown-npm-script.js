import { READMES } from "../src/link-helpers.js";
import { codeBlocks, withoutBlocks } from "../src/markdown.js";

const SHELL = [
  "",
  "sh",
  "bash",
  "shell",
  "zsh",
  "console",
  "shell-session",
  "shellsession",
  "powershell",
  "text",
];
const RUN = /(?:^|&&|;)\s*(?:[$>]\s+)?(p?npm) run(?:-script)?\s+([\w:.-]+)(?=$|[\s;&|])(.*)/;
// The command is for another folder, or for several packages.
const ELSEWHERE = [
  /(?:^|\s)(?:cd|pushd|npx|create|init|degit)\s/,
  /\s(?:--prefix|-C|-w|--workspaces?|-ws|--filter|-F|--dir|-r|--recursive)\b/,
];
const isElsewhere = (text) => ELSEWHERE.some((part) => part.test(text));
// Sections about working on the project itself, and not about using it.
const OWN = /develop|contribut|build|test|hack|local|source|script|release|lint/i;

function headingAbove(titles, line) {
  return titles.findLast((title) => title.line < line)?.text ?? "";
}

function check(file, scripts, isApp) {
  const titles = withoutBlocks(file.text)
    .split("\n")
    .map((text, i) => ({ text, line: i + 1 }))
    .filter(({ text }) => /^#{1,6}\s/.test(text));

  return codeBlocks(file.text)
    .filter(({ language, lines }) => SHELL.includes(language) && !lines.some(({ text }) => isElsewhere(text)))
    .flatMap(({ lines }) => lines)
    .flatMap(({ text, line }) => {
      const [, tool, name, rest] = RUN.exec(text) ?? [];
      if (!name || name.startsWith("-") || name === "env" || Object.hasOwn(scripts, name)) return [];
      // It fails without an error, or the README tells the reader to add it.
      if (/--if-present/.test(rest) || file.text.includes(`"${name}":`)) return [];
      if (!isApp && !OWN.test(headingAbove(titles, line))) return [];
      return [
        {
          file: file.path,
          line,
          message: `"${tool} run ${name}" fails, because package.json has no script with that name.`,
          fix: `Correct the name, or add the script. The ones there are: ${Object.keys(scripts).join(", ")}.`,
        },
      ];
    });
}

export default {
  id: "readme-unknown-npm-script",
  title: "README command that package.json does not have",
  severity: "warning",
  files: READMES.map((glob) => glob.replace(",docs/", "")),
  run({ files, file, has }) {
    const { data } = file("package.json")?.json ?? {};
    if (typeof data?.scripts !== "object" || data.scripts === null) return [];
    if (data.workspaces || has("pnpm-workspace.yaml") || has("lerna.json")) return [];
    return files.flatMap((readme) => check(readme, data.scripts, data.private === true));
  },
};
