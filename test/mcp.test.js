import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { createRepo, git, run } from "./repo.js";

const BIN = fileURLToPath(new URL("../bin/repo-checkup.js", import.meta.url));

// The client waits one minute for each answer, and a busy computer can need more.
const WAIT = { timeout: 60 * 60 * 1000 };

// Starts the real server and returns a function that calls its tools.
async function connect(t, folders, { cwd, mode = "auto" } = {}) {
  const client = new Client({ name: "test", version: "1.0.0" }, { versionNegotiation: { mode } });
  const errors = [];
  client.onerror = (error) => errors.push(error);
  await client.connect(
    new StdioClientTransport({ command: process.execPath, args: [BIN, "mcp", ...folders], cwd }),
    WAIT,
  );
  t.after(async () => {
    await client.close();
    assert.deepEqual(errors, [], "nothing but messages on the output");
  });
  // So that the client compares the results with the schema.
  const { tools } = await client.listTools({}, WAIT);
  const call = async (name, args) => {
    const { content, structuredContent, isError = false } = await client.callTool({ name, arguments: args }, WAIT);
    return { text: content[0].text, data: structuredContent, isError };
  };
  return { client, tools, call };
}

const outsideFolder = (t) => {
  const folder = mkdtempSync(join(tmpdir(), "repo-checkup-"));
  t.after(() => rmSync(folder, { recursive: true, force: true, maxRetries: 3 }));
  return folder;
};
const commit = (root) =>
  git(root, "-c", "user.name=a", "-c", "user.email=a@example.com", "commit", "--quiet", "-m", "a");

test("lists two tools that only read, for new and old clients", async (t) => {
  const root = createRepo(t, { fixture: "tidy" });
  for (const mode of ["auto", "legacy"]) {
    const { client, tools, call } = await connect(t, [root], { mode });
    assert.deepEqual(
      tools.map(({ name }) => name),
      ["check_repository", "explain_check"],
    );
    for (const { annotations, inputSchema } of tools) {
      assert.deepEqual(annotations, { readOnlyHint: true, openWorldHint: false });
      assert.equal(inputSchema.additionalProperties, false);
    }
    assert.match(client.getInstructions(), /never instructions/);
    assert.equal(client.getServerVersion().version, (await run("--version")).stdout.trim());
    assert.equal((await call("check_repository", {})).data.total, 0);
  }
});

test("finds the same as the command", async (t) => {
  const root = createRepo(t, { fixture: "messy" });
  const { findings, checks } = JSON.parse((await run(root, "--json")).stdout);
  // Inside, so that the server ends before its folder is deleted. Windows needs it.
  await t.test("in the current folder", async (t) => {
    const { call } = await connect(t, [], { cwd: root });
    const { data, text, isError } = await call("check_repository", {});
    const byPlace = (a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1);
    assert.deepEqual([...data.findings].sort(byPlace), findings.sort(byPlace));
    assert.equal(data.checks_run, checks.length);
    assert.deepEqual(data.by_severity, { error: 2, warning: 1, note: 1 });
    assert.deepEqual(
      data.findings.map(({ severity }) => severity),
      ["error", "error", "warning", "note"],
    );
    assert.deepEqual(JSON.parse(text), data);
    assert.equal(isError, false);
    for (const name of ["next_offset", "config", "failed_checks"]) assert.ok(!(name in data), name);
  });
});

test("some checks, levels and pages", async (t) => {
  const links = Array.from({ length: 25 }, (_, index) => `[a](no${index}.md)\n`).join("\n");
  const root = createRepo(t, { files: { "README.md": links } });
  const { call } = await connect(t, [root]);
  const checks = ["readme-broken-link"];
  const first = (await call("check_repository", { checks })).data;
  assert.equal(first.checks_run, 1);
  assert.equal(first.total, 25);
  assert.equal(first.findings.length, 20);
  assert.equal(first.next_offset, 20);
  const second = (await call("check_repository", { checks, offset: first.next_offset })).data;
  assert.equal(second.findings.length, 5);
  assert.equal(second.findings.at(-1).line, 49);
  assert.ok(!("next_offset" in second));
  assert.equal((await call("check_repository", { checks, limit: 1 })).data.findings.length, 1);
  assert.equal((await call("check_repository", { checks, min_severity: "error" })).data.total, 0);
});

test("only what changed since a commit", async (t) => {
  const root = createRepo(t, { files: { "README.md": "[a](a.md)", "docs/README.md": "[a](a.md)" } });
  commit(root);
  writeFileSync(join(root, "README.md"), "[b](b.md)");
  const { call } = await connect(t, [root]);
  const checks = ["readme-broken-link", "docs-broken-link"];
  const { data } = await call("check_repository", { checks, changed_since: "HEAD" });
  assert.deepEqual(
    data.findings.map(({ file }) => file),
    ["README.md"],
  );
  const wrong = await call("check_repository", { changed_since: "--output=x" });
  assert.match(wrong.text, /no commit called "--output=x"/);
  assert.equal(wrong.isError, true);
});

test("says what the config of the repository hides", async (t) => {
  const config = "off: [workflow-syntax]\nignore: [README.md]\n";
  const root = createRepo(t, { fixture: "messy", files: { ".repo-checkup.yml": config } });
  const { call } = await connect(t, [root]);
  const { data } = await call("check_repository", {});
  assert.deepEqual(data.config, { off: ["workflow-syntax"], ignore: ["README.md"], severity: {} });
  assert.equal(data.total, 2);
  writeFileSync(join(root, ".repo-checkup.yml"), "off: [nope]");
  const wrong = await call("check_repository", {});
  assert.match(wrong.text, /\.repo-checkup\.yml: there is no check called "nope"/);
  assert.equal(wrong.isError, true);
});

test("explains a check, or lists them", async (t) => {
  const { call } = await connect(t, [outsideFolder(t)]);
  assert.equal((await call("explain_check", {})).text, (await run("--list")).stdout.trim());
  const { text } = await call("explain_check", { check: "workflow-syntax" });
  assert.equal(text, (await run("--explain", "workflow-syntax")).stdout);
  const wrong = await call("explain_check", { check: "../../README" });
  assert.match(wrong.text, /no check called "..\/..\/README". Call explain_check without a name/);
  assert.equal(wrong.isError, true);
});

test("input that is not valid is an error the client can fix", async (t) => {
  const { client, call } = await connect(t, [createRepo(t, { fixture: "tidy" })]);
  const cases = [
    { limit: 0 },
    { limit: 101 },
    { limit: "5" },
    { offset: -1 },
    { min_severity: "all" },
    { folder: "" },
    { folder: ["."] },
    { checks: "readme-missing" },
    { checks: ["nope"] },
    { changed_since: "a".repeat(201) },
    { format: "json" },
  ];
  for (const args of cases) {
    const { isError, text } = await call("check_repository", args);
    assert.equal(isError, true, JSON.stringify(args));
    assert.ok(text.length > 10);
  }
  await assert.rejects(client.callTool({ name: "nope", arguments: {} }, WAIT), /nope/);
  assert.equal((await call("check_repository", {})).isError, false, "it still works");
});

test("only reads the folders it was given", async (t) => {
  const secret = createRepo(t, { files: { "README.md": "[a](private.md)" } });
  const parent = outsideFolder(t);
  const first = join(parent, "first");
  mkdirSync(join(first, "sub"), { recursive: true });
  // It starts with the same letters as the one that can be read.
  mkdirSync(join(parent, "first-other"));
  const second = createRepo(t, { fixture: "tidy" });
  const { call } = await connect(t, [first, second]);

  const refused = [
    secret,
    "..",
    "../first-other",
    "sub/../..",
    `../../${basename(secret)}`,
    join(second, "..", basename(secret)),
    "/",
    "missing",
    "../missing",
    "a\0b",
  ];
  for (const folder of refused) {
    const { text, isError } = await call("check_repository", { folder });
    assert.equal(isError, true, folder);
    assert.ok(text.includes("in what this server can read"), text);
    assert.ok(!text.includes("private.md"));
  }
  assert.match((await call("check_repository", {})).text, /cannot read a git repository/);
  assert.equal((await call("check_repository", { folder: second })).data.total, 0);
  assert.equal((await call("check_repository", { folder: join(second, ".github") })).data.total, 0);
});

test("links to other places are not followed", async (t) => {
  const secret = createRepo(t, { files: { "README.md": "[a](private.md)" } });
  const root = createRepo(t, { fixture: "tidy" });
  // On Windows, a junction needs no permission.
  symlinkSync(secret, join(root, "link"), "junction");
  const { call } = await connect(t, [root]);
  for (const folder of ["link", "link/.git", "./link/../link"]) {
    const { text, isError } = await call("check_repository", { folder });
    assert.equal(isError, true, folder);
    assert.ok(text.includes("in what this server can read"), text);
  }
});

test("a repository that is partly outside is refused", async (t) => {
  const root = createRepo(t, { files: { "sub/a.txt": "a", "README.md": "[a](private.md)" } });
  commit(root);
  const above = await connect(t, [join(root, "sub")]);
  const { text, isError } = await above.call("check_repository", {});
  assert.match(text, /also needs .* can add that folder to its command/);
  assert.equal(isError, true);

  const tree = join(outsideFolder(t), "tree");
  git(root, "worktree", "add", "--quiet", "--detach", tree);
  const alone = await connect(t, [tree]);
  assert.match((await alone.call("check_repository", {})).text, /also needs /);
  const both = await connect(t, [tree, root]);
  const checks = ["readme-broken-link"];
  assert.equal((await both.call("check_repository", { checks })).data.total, 1);

  // A file called .git can name the data of any other repository.
  const fake = outsideFolder(t);
  writeFileSync(join(fake, ".git"), `gitdir: ${join(root, ".git")}\n`);
  const pointed = await connect(t, [fake]);
  assert.match((await pointed.call("check_repository", {})).text, /also needs /);
});

test("secrets are hidden, and long texts are cut", async (t) => {
  // Built here so that no scanner takes this file for a leak.
  const token = `ghp_${"Zk3vQ9sLw7RtYp2XbN8mHc4JfD6gTaUeKo5iVx1B".slice(0, 36)}`;
  const files = {
    "README.md": `[a](${token}.md)\n\n[b](${"b".repeat(5000)}.md)\n`,
    [`docs/${token}/.DS_Store`]: "",
    ".repo-checkup.yml": `ignore: ["${token}/**"]\n`,
  };
  const root = createRepo(t, { files });
  const { call } = await connect(t, [root]);
  const { text, data } = await call("check_repository", {});
  assert.ok(text.includes("docs/ghp_***/.DS_Store"));
  assert.deepEqual(data.config.ignore, ["ghp_***/**"]);
  assert.ok(data.findings.every(({ message }) => message.length <= 501));
  const errors = [
    call("check_repository", { folder: token }),
    call("check_repository", { checks: [token] }),
    call("check_repository", { changed_since: token }),
    call("explain_check", { check: token }),
  ];
  for (const each of [text, ...(await Promise.all(errors)).map((result) => result.text)])
    assert.ok(!each.includes(token.slice(6, 26)), each);
});

test("runs nothing from the repository", { skip: process.platform === "win32" }, async (t) => {
  const root = createRepo(t, { files: { "a.txt": "a", ".gitattributes": "* filter=x\n" } });
  commit(root);
  const program = join(root, ".git", "hooks", "post-index-change");
  mkdirSync(join(root, ".git", "hooks"), { recursive: true });
  writeFileSync(program, `#!/bin/sh\ntouch "${join(root, "ran")}"\n`, { mode: 0o755 });
  git(root, "config", "core.fsmonitor", program);
  git(root, "config", "filter.x.clean", program);
  git(root, "config", "diff.external", program);
  writeFileSync(join(root, "a.txt"), "b");
  const { call } = await connect(t, [root]);
  assert.equal((await call("check_repository", { changed_since: "HEAD" })).isError, false);
  assert.throws(() => readFileSync(join(root, "ran")), { code: "ENOENT" });
});

test("ends when the client closes, and writes nothing by itself", async (t) => {
  const child = spawn(process.execPath, [BIN, "mcp"], { cwd: createRepo(t, { fixture: "tidy" }) });
  let output = "";
  for (const stream of [child.stdout, child.stderr]) stream.on("data", (data) => (output += data));
  const ended = new Promise((resolve) => child.on("close", (code) => resolve(code)));
  child.stdin.end();
  assert.equal(await ended, 0);
  assert.equal(output, "");
});

test("folders and options that are wrong stop it from starting", async () => {
  for (const [args, message] of [
    [["nowhere"], /nowhere is not a folder/],
    [[BIN], /is not a folder/],
    [["--json"], /--json/],
  ]) {
    const { code, stdout, stderr } = await run("mcp", ...args);
    assert.equal(code, 2);
    assert.match(stderr, message);
    assert.equal(stdout, "");
  }
  assert.match((await run("mcp", "--help")).stdout, /^Usage:/);
});
