// macOS and Windows also take different ways to write an accent as the same.
const same = (path) => path.normalize("NFC").toLowerCase();

// Every tracked path and the folders above it, with whether it is a folder.
function everything(paths) {
  const all = new Map();
  for (const path of paths) {
    all.set(path, false);
    for (let end = path.lastIndexOf("/"); end > 0; end = path.lastIndexOf("/", end - 1)) {
      const folder = path.slice(0, end);
      if (all.has(folder)) break;
      all.set(folder, true);
    }
  }
  return all;
}

function run({ paths }) {
  const groups = Map.groupBy(everything(paths), ([path]) => same(path));
  return [...groups.values()]
    .filter((group) => group.length > 1 && group.some(([, isFolder]) => !isFolder))
    .map((group) => {
      const [[first], [second]] = group.sort(([a], [b]) => (a < b ? -1 : 1));
      return {
        file: second,
        message:
          `"${first}" and "${second}" are the same path on macOS and Windows, ` +
          "so only one of them can exist there.",
        fix: 'Delete the one that is not needed with "git rm --cached", or give it another name.',
      };
    });
}

export default {
  id: "git-case-collision",
  title: "Paths that are the same on macOS and Windows",
  severity: "error",
  files: ["**"],
  run,
};
