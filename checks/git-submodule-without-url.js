const FILE = ".gitmodules";

const unquote = (value) => value.replace(/^"(.*)"$/, "$1");

// The submodules of .gitmodules as { path, url, line }.
function declared(file) {
  const all = [];
  (file?.lines ?? []).forEach((text, i) => {
    if (/^\s*\[\s*submodule\b/i.test(text)) all.push({ line: i + 1 });
    const [, key, value] = /^\s*(path|url)\s*=\s*(.*?)\s*$/i.exec(text) ?? [];
    if (key && all.length) all.at(-1)[key.toLowerCase()] = unquote(value);
  });
  return all;
}

function run({ submodules, file }) {
  const modules = declared(file(FILE));
  return submodules.flatMap((path) => {
    const module = modules.find((other) => other.path?.replace(/\/$/, "") === path);
    if (module?.url) return [];
    if (module) {
      return {
        file: FILE,
        line: module.line,
        message: `The submodule "${path}" has no address, so nobody can download it.`,
        fix: 'Add its "url".',
      };
    }
    return {
      file: path,
      message: `"${path}" is stored as a submodule but is not in ${FILE}, so its files are missing for everybody else.`,
      fix:
        `If it should be part of this repository, run "git rm --cached ${path}", ` +
        'delete the .git folder inside it and add it again. If not, use "git submodule add".',
    };
  });
}

export default {
  id: "git-submodule-without-url",
  title: "Submodule that nobody can download",
  severity: "error",
  files: ["**"],
  run,
};
