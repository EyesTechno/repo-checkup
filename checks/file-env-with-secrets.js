import { isTest, nameOf } from "../src/path-helpers.js";

// Files with values that are meant to be shared.
const SHARED = /example|sample|template|dist$|defaults?$|schema|\.(test|testing|ci|dev|development)(\.|$)/i;
// Web frameworks put variables with these names in the page, for everybody.
const PUBLIC = /^(VITE|NEXT_PUBLIC|REACT_APP|EXPO_PUBLIC|NUXT_PUBLIC|GATSBY|VUE_APP|PUBLIC)_/;
const SECRET = /(^|_)(SECRET|TOKEN|PASSWORD|PASSWD|PRIVATE_KEY|SECRET_KEY|API_KEY|ACCESS_KEY)$/;
const LINE = /^\s*(?:export\s+)?([A-Za-z_]\w*)\s*=\s*(?:"([^"]*)"|'([^']*)'|(.*?))\s*(?:\s#.*)?$/;
const EXAMPLE = new RegExp(
  [
    "change|replace|example|sample|dummy|fake|placeholder|your|todo|xxx",
    "secret|password|default|local|test",
    "123456|abcdef",
  ].join("|"),
  "i",
);

// Long enough and with letters and numbers, as made by a program.
const looksReal = (value) =>
  /^[\w+/=.~!@#%^&*-]{16,}$/.test(value) &&
  /\d/.test(value) &&
  /[a-z]/i.test(value) &&
  new Set(value).size >= 8 &&
  !EXAMPLE.test(value);

function check({ path, text, lines }) {
  // Symfony keeps this file in git on purpose, without the real values.
  if (isTest(path) || SHARED.test(nameOf(path)) || text.includes("###> symfony/")) return [];
  const names = lines.flatMap((line, i) => {
    const [, name, double, single, plain] = LINE.exec(line) ?? [];
    const isSecret = name && SECRET.test(name.toUpperCase()) && !PUBLIC.test(name);
    return isSecret && looksReal(double ?? single ?? plain) ? [{ name, line: i + 1 }] : [];
  });
  if (!names.length) return [];
  const all = names.map(({ name }) => name).join(", ");
  return {
    file: path,
    line: names[0].line,
    message: `This file is in git and holds what looks like the real value of ${all}.`,
    fix:
      "Change those secrets first, because they stay in the git history. " +
      `Then run "git rm --cached ${path}" and add it to .gitignore.`,
  };
}

export default {
  id: "file-env-with-secrets",
  title: "File of variables with secrets",
  severity: "error",
  files: ["**/.env", "**/.env.*"],
  run: ({ files }) => files.flatMap(check),
};
