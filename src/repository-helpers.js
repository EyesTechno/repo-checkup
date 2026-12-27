// Helpers for checks that need to know which GitHub repository this is.

// Such as "git+https://github.com/", "ssh://git@github.com/" or "git@github.com:".
const HOST = String.raw`(?:git\+)?(?:https?://(?:www\.)?|git://|ssh://git@|git@)github\.com[/:]`;
const OWNER_AND_NAME = String.raw`([\w.-]+/[\w.-]+?)`;
const GITHUB = new RegExp(String.raw`^${HOST}${OWNER_AND_NAME}(?:\.git)?/?(?:#.*)?$`, "i");

const SOURCES = [
  [
    "package.json",
    ({ json }) => {
      const repository = json.data?.repository;
      const url = typeof repository === "string" ? repository : repository?.url;
      if (typeof url !== "string") return null;
      return /^(?:github:)?([\w.-]+\/[\w.-]+)$/.exec(url)?.[1] ?? GITHUB.exec(url)?.[1];
    },
  ],
  ["Cargo.toml", ({ text }) => GITHUB.exec(/^repository\s*=\s*"([^"]*)"/m.exec(text)?.[1])?.[1]],
  [
    "pyproject.toml",
    ({ text }) =>
      GITHUB.exec(/^"?(?:repository|source|source code)"?\s*=\s*"([^"]*)"/im.exec(text)?.[1])?.[1],
  ],
  ["go.mod", ({ text }) => /^module\s+github\.com\/([\w.-]+\/[\w.-]+)/m.exec(text)?.[1]],
];

// The repository as owner/name in lower case, from what its main manifest says.
// Null if none says it, because a clone does not have to know.
export function ownRepository({ file }) {
  for (const [path, read] of SOURCES) {
    const name = file(path) && read(file(path));
    if (name) return name.toLowerCase();
  }
  return null;
}
