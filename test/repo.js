import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { main } from "../src/cli.js";

export const git = (root, ...args) => execFileSync("git", ["-C", root, ...args], { encoding: "utf8" });

// A real repository in a temporary folder, deleted when the test ends.
export function createRepo(t, { fixture, files = {} } = {}) {
  const root = mkdtempSync(join(tmpdir(), "repo-checkup-"));
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 3 }));
  if (fixture) {
    cpSync(fileURLToPath(new URL(`fixtures/${fixture}`, import.meta.url)), root, { recursive: true });
  }
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  git(root, "init", "--quiet");
  git(root, "config", "core.autocrlf", "false");
  git(root, "add", "--all");
  return root;
}

// Runs the command and returns its exit code and what it printed.
export async function run(...args) {
  const out = { stdout: "", stderr: "" };
  const stream = (name) => ({ write: (text) => (out[name] += text) });
  const code = await main(args, stream("stdout"), stream("stderr"));
  return { code, ...out };
}
