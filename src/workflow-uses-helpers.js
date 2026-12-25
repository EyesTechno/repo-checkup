// What a "uses" points to, or undefined if it is not known.
// - { kind: "workspace", path } for ./path, looked up in the files of the job
// - { kind: "repository", path } for $/path, in the repository of the workflow
// - { kind: "remote", owner, name, path, ref } for owner/repo/path@ref
export function parseUses(uses) {
  if (typeof uses !== "string" || uses.includes("${{")) return;
  const local = /^(\.|\$)\/(.*)$/s.exec(uses.trim());
  if (local) return { kind: local[1] === "$" ? "repository" : "workspace", path: tidy(local[2]) };
  const remote = /^([\w.-]+)\/([\w.-]+)((?:\/[^@\s]+)?)@(\S+)$/.exec(uses.trim());
  if (!remote) return;
  const [, owner, repo, path, ref] = remote;
  return { kind: "remote", owner, name: `${owner}/${repo}`.toLowerCase(), path: tidy(path), ref };
}

const tidy = (path) => path.split("/").filter((part) => part && part !== ".").join("/");

// The numbers of a version such as v4 or v4.1.0, or undefined for other refs.
export function versionOf(ref) {
  const parts = /^v?(\d{1,4})(?:\.(\d+))?(?:\.(\d+))?$/.exec(ref)?.slice(1);
  return parts?.map((part) => (part === undefined ? undefined : Number(part)));
}
