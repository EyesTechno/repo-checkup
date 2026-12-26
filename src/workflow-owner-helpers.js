// Who owns the repository on GitHub, in lower case, from what its files say. Empty if they do not.
const SOURCES = {
  "package.json":
    /"repository"\s*:\s*(?:\{[^}]*?"url"\s*:\s*)?"(?:[^"]*github\.com[/:]|github:)?([\w-]+)\/[\w.-]+"/,
  "go.mod": /^module\s+github\.com\/([\w-]+)\//m,
  "Cargo.toml": /^(?:repository|homepage)\s*=\s*"https:\/\/github\.com\/([\w-]+)\//m,
  "pyproject.toml": /=\s*"https:\/\/github\.com\/([\w-]+)\//,
  "composer.json": /"name"\s*:\s*"([\w-]+)\//,
};

const IN_WORKFLOWS = /github\.repository(?:_owner)?\s*[=!]=\s*'([\w-]+)[/']/g;

export function owners({ files, file }) {
  const found = Object.entries(SOURCES).map(([path, regexp]) => regexp.exec(file(path)?.text ?? "")?.[1]);
  for (const workflow of files) {
    for (const match of workflow.text.matchAll(IN_WORKFLOWS)) found.push(match[1]);
  }
  return new Set(found.filter(Boolean).map((name) => name.toLowerCase()));
}
