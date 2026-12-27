import assert from "node:assert/strict";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { changedPaths, createReader, findRoot, GitFacts, trackedEntries } from "../src/git.js";
import { parseYaml } from "../src/yaml.js";
import { createRepo, git, run } from "./repo.js";

const summary = (stdout) =>
  JSON.parse(stdout).findings.map(({ check, file, line }) => `${file}:${line} ${check}`);

test("finds what is wrong in the messy fixture", async (t) => {
  const { code, stdout, stderr } = await run(createRepo(t, { fixture: "messy" }), "--json");
  assert.deepEqual(summary(stdout), [
    ".github/workflows/broken.yml:8 workflow-syntax",
    ".github/workflows/greet.yml:6 workflow-permissions",
    ".github/workflows/greet.yml:9 workflow-script-injection",
    "README.md:3 readme-broken-link",
  ]);
  assert.equal(stderr, "");
  assert.equal(code, 1);
});

test("finds nothing in the tidy fixture", async (t) => {
  const { code, stdout } = await run(createRepo(t, { fixture: "tidy" }), "--fail-on", "note");
  assert.match(stdout, /^No problems found/);
  assert.equal(code, 0);
});

test("the exit code depends on the severity", async (t) => {
  const root = createRepo(t, { files: { "README.md": "[a](a.md)" } });
  assert.equal((await run(root)).code, 0);
  assert.equal((await run(root, "--fail-on", "warning")).code, 1);
  assert.equal((await run(root, "--fail-on", "never")).code, 0);
});

test("the config turns off checks and ignores paths", async (t) => {
  const config = "off: [workflow-syntax, workflow-permissions]\nignore: [README.md]\n";
  const root = createRepo(t, { fixture: "messy", files: { ".repo-checkup.yml": config } });
  assert.deepEqual(summary((await run(root, "--json")).stdout), [
    ".github/workflows/greet.yml:9 workflow-script-injection",
  ]);
  const only = await run(root, "--json", "--only", "workflow-syntax");
  assert.deepEqual(summary(only.stdout), [".github/workflows/broken.yml:8 workflow-syntax"]);
});

test("the config changes the level of a check", async (t) => {
  const files = { "README.md": "[a](a.md)", ".repo-checkup.yml": "severity: { readme-broken-link: error }" };
  const { code, stdout } = await run(createRepo(t, { files }), "--only", "readme-broken-link");
  assert.match(stdout, /^error README.md:1/);
  assert.equal(code, 1);
});

test("a comment ignores one finding", async (t) => {
  const text = "<!-- repo-checkup-ignore: readme-broken-link -->\n[a](a.md)\n\n[b](b.md)\n";
  const { stdout } = await run(createRepo(t, { files: { "README.md": text } }), "--json");
  assert.deepEqual(summary(stdout), ["README.md:4 readme-broken-link"]);
});

test("works from a folder inside the repository, and only sees tracked files", async (t) => {
  const root = createRepo(t, { files: { "src/a.js": "", "README.md": "[new](new.md)" } });
  writeFileSync(join(root, "new.md"), "");
  assert.deepEqual(summary((await run(join(root, "src"), "--json")).stdout), [
    "README.md:1 readme-broken-link",
  ]);
});

test("only what changed since a commit", { skip: process.platform === "win32" }, async (t) => {
  const link = (name) => `[a](${name}.md)`;
  const files = { "README.md": link("a"), "docs/README.md": link("a"), ".github/README.md": link("a") };
  const root = createRepo(t, { files: { ...files, "b.txt": "b", ".gitattributes": "* filter=x\n" } });
  const commit = () =>
    git(root, "-c", "user.name=a", "-c", "user.email=a@example.com", "commit", "--quiet", "-am", "a");
  commit();
  git(root, "branch", "start");
  writeFileSync(join(root, "README.md"), link("other"));
  commit();
  writeFileSync(join(root, ".github/README.md"), link("another"));
  // Comparing a file with the same content would run this program.
  git(root, "config", "filter.x.clean", `touch "${join(root, "ran")}"; cat`);
  git(root, "config", "filter.x.required", "true");
  writeFileSync(join(root, "b.txt"), "b");

  const found = async (ref) => {
    const { stdout } = await run(root, "--json", "--only", "readme-broken-link", "--changed", ref);
    return summary(stdout).map((text) => text.split(":")[0]);
  };
  assert.deepEqual(await found("start"), [".github/README.md", "README.md"]);
  assert.deepEqual(await found("HEAD"), [".github/README.md"]);
  assert.ok(!existsSync(join(root, "ran")));

  // A file with another date and the same content is not a change.
  utimesSync(join(root, "docs/README.md"), new Date(0), new Date(0));
  assert.deepEqual(await found("HEAD"), [".github/README.md"]);

  const { code, stderr } = await run(root, "--changed", "--nope");
  assert.equal(code, 2);
  const missing = await run(root, "--changed=nope");
  assert.match(missing.stderr, /no commit called "nope"/);
  assert.equal(missing.code, 2);
  assert.ok(stderr);
});

test("comparing with a commit runs and changes nothing", async (t) => {
  const root = createRepo(t, { files: { "a.txt": "a", "b.txt": "b", ".gitattributes": "* filter=x=y\n" } });
  git(root, "-c", "user.name=a", "-c", "user.email=a@example.com", "commit", "--quiet", "-m", "a");
  const ran = join(root, "ran").replaceAll("\\", "/");
  const hook = join(root, ".git", "hooks", "post-index-change");
  mkdirSync(join(root, ".git", "hooks"), { recursive: true });
  writeFileSync(hook, `#!/bin/sh\ntouch "${ran}"\n`, { mode: 0o755 });
  // With "-c", the name of this filter would be cut at the "=".
  git(root, "config", "filter.x=y.clean", `touch "${ran}"; cat`);
  git(root, "config", "filter.x=y.required", "true");
  utimesSync(join(root, "a.txt"), new Date(0), new Date(0));
  // The same size and the same second, as when a program edits it right after git.
  writeFileSync(join(root, "b.txt"), "c");

  const index = join(root, ".git", "index");
  const before = readFileSync(index);
  assert.deepEqual([...changedPaths(findRoot(root), "HEAD")], ["b.txt"]);
  assert.ok(!existsSync(ran), "no program was run");
  assert.ok(readFileSync(index).equals(before), "the index is the same");
});

test("a token used as a name is hidden in every format", async (t) => {
  // Built here so that no scanner takes this file for a leak.
  const text = "Zk3vQ9sLw7RtYp2XbN8mHc4JfD6gTaUeKo5iVx1B".repeat(2);
  const tokens = [
    ...["ghp", "npm"].map((name) => `${name}_${text.slice(0, 36)}`),
    ["github", "pat", text.slice(0, 22), text.slice(0, 59)].join("_"),
    `glpat-${text.slice(0, 20)}`,
    ["xoxb", "2847561930", "5839201746", text.slice(0, 24)].join("-"),
    ["sk", "live", text.slice(0, 24)].join("_"),
  ];
  for (const token of tokens) {
    const root = createRepo(t, {
      files: {
        "README.md": `[a](${token}.md) [b](#${token})\n`,
        "package.json": JSON.stringify({ scripts: { a: `npm run ${token}` } }),
        [`docs/my_${token}/README.md`]: "[a](no.md)\n",
        [`docs/${token}/.DS_Store`]: "",
        ".github/workflows/a.yml": `on: push\njobs:\n  a:\n    needs: ${token}\n    steps: []\n`,
      },
    });
    const file = join(root, "summary.md");
    for (const format of ["text", "json", "github", "sarif"]) {
      const { stdout, stderr } = await run(root, "--format", format, "--summary", file);
      const all = `${stdout}${stderr}${readFileSync(file, "utf8")}`.replace(/&#(\d+);/g, (_, code) =>
        String.fromCodePoint(code),
      );
      assert.ok(
        !all.toLowerCase().includes(token.toLowerCase().slice(6, 26)),
        `${format} ${token.slice(0, 4)}`,
      );
      assert.ok(stdout.includes(`docs/${token.slice(0, 4)}***/.DS_Store`), "the path is still clear");
    }
    const { stderr } = await run(root, "--only", token);
    assert.ok(!stderr.includes(token));
    git(root, "mv", "README.md", ".repo-checkup.yml");
    writeFileSync(join(root, ".repo-checkup.yml"), `off: [${token}]\n`);
    const broken = await run(root);
    assert.equal(broken.code, 2);
    assert.ok(!broken.stderr.includes(token));
  }
});

test("the summary is added to a file", async (t) => {
  const root = createRepo(t, { files: { "README.md": "[a](a.md)" } });
  const file = join(root, "summary.md");
  writeFileSync(file, "Before\n");
  const { stdout } = await run(root, "--only", "readme-broken-link", "--format=github", `--summary=${file}`);
  assert.match(stdout, /^::warning file=README.md,line=1/);
  assert.match(readFileSync(file, "utf8"), /^Before\n### repo-checkup\n[^]*Warning \| README/);
});

test("mistakes exit with 2", async (t) => {
  const root = createRepo(t, { files: { ".repo-checkup.yml": "off: [nope]" } });
  const outside = mkdtempSync(join(tmpdir(), "repo-checkup-"));
  t.after(() => rmSync(outside, { recursive: true }));
  const cases = [
    [[root], /no check called "nope"/],
    [[outside], /cannot read a git repository.*Run it in the folder of a project that uses git/],
    [[join(outside, "nope")], /there is no folder called ".*nope"/],
    [["--format", "xml"], /--format must be one of/],
    [["--fail-on", "all"], /--fail-on must be one of/],
    [["--only", "nope"], /--only: there is no check called "nope"\. --list shows them all/],
    [["--only", "readme-link"], /Did you mean [\w-]+, readme-broken-link, [\w-]+\?/],
    [["--wat"], /wat/],
    [["a", "b"], /only one folder/],
  ];
  for (const [args, message] of cases) {
    const { code, stderr, stdout } = await run(...args);
    assert.equal(code, 2);
    assert.match(stderr, message);
    assert.equal(stdout, "");
  }
});

test("help, version and list", async () => {
  assert.match((await run("--help")).stdout, /^Usage:/);
  assert.match((await run("--version")).stdout, /^\d+\.\d+\.\d+\n$/);
  assert.match((await run("--list")).stdout, /^workflow-syntax \(error\): /m);
});

test("explains a check", async () => {
  const { code, stdout } = await run("--explain", "workflow-syntax");
  assert.match(stdout, /^# workflow-syntax\n[^]*## How to fix it/);
  assert.equal(code, 0);
  const wrong = await run("--explain", "../../README");
  assert.match(wrong.stderr, /--explain: there is no check called/);
  assert.equal(wrong.code, 2);
});

test("the hook for pre-commit runs a command that exists", () => {
  const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
  const [hook] = parseYaml(read(".pre-commit-hooks.yaml")).data;
  assert.ok(Object.hasOwn(JSON.parse(read("package.json")).bin, hook.entry));
  assert.equal(hook.pass_filenames, false, "only one folder can be checked at a time");
});

test("links are never followed", { skip: process.platform === "win32" }, (t) => {
  const outside = mkdtempSync(join(tmpdir(), "repo-checkup-"));
  t.after(() => rmSync(outside, { recursive: true }));
  writeFileSync(join(outside, "secret.txt"), "secret");
  const root = createRepo(t, { files: { "dir/secret.txt": "fine", "a.txt": "a" } });
  symlinkSync(join(outside, "secret.txt"), join(root, "link.txt"));
  git(root, "add", "--all");
  // Tracked as a folder, but a link by the time it is read.
  rmSync(join(root, "dir"), { recursive: true });
  symlinkSync(outside, join(root, "dir"));

  const read = createReader(findRoot(root));
  assert.equal(read("a.txt"), "a");
  assert.equal(read("link.txt"), null);
  assert.equal(read("dir/secret.txt"), null);
  assert.equal(trackedEntries(root).find(({ path }) => path === "link.txt").kind, "symlink");
});

test("binary, large and deleted files are not read", (t) => {
  const root = createRepo(t, {
    files: { "a.bin": "a\0b", "big.txt": "a".repeat(1024 * 1024 + 1), "gone.txt": "a" },
  });
  rmSync(join(root, "gone.txt"));
  const read = createReader(findRoot(root));
  for (const { path } of trackedEntries(root)) assert.equal(read(path), null, path);
  const lock = createRepo(t, { files: { "app/package-lock.json": " ".repeat(1024 * 1024 + 1) } });
  assert.equal(createReader(findRoot(lock))("app/package-lock.json").length, 1024 * 1024 + 1);
});

test("programs named in the git config are not run", { skip: process.platform === "win32" }, async (t) => {
  const root = createRepo(t, { files: { "a.txt": "a" } });
  const hooks = join(root, "hooks");
  mkdirSync(hooks);
  const hook = join(hooks, "monitor");
  writeFileSync(hook, `#!/bin/sh\ntouch "${join(root, "ran")}"\n`, { mode: 0o755 });
  git(root, "config", "core.fsmonitor", hook);
  assert.equal((await run(root)).code, 0);
  assert.ok(!existsSync(join(root, "ran")));
  git(root, "ls-files");
  t.diagnostic(`git alone runs it: ${existsSync(join(root, "ran"))}`);
});

test("git tells the mode, the line ends and what is ignored", (t) => {
  const root = createRepo(t, {
    files: {
      "a.sh": "a\r\nb\r\n",
      "b.txt": "a\nb\r\n",
      "c.txt": "a\n",
      "d.bin": "a\0",
      "sub/log.txt": "x\n",
    },
  });
  writeFileSync(join(root, ".gitignore"), "log.txt\ndist/\n");
  // The settings of the person who runs it do not count.
  writeFileSync(join(root, ".git", "info", "exclude"), "c.txt\n");
  git(root, "update-index", "--chmod=+x", "a.sh");

  const executable = trackedEntries(root).filter((entry) => entry.executable);
  assert.deepEqual(
    executable.map(({ path }) => path),
    ["a.sh"],
  );
  const facts = new GitFacts(findRoot(root));
  const ends = ["a.sh", "b.txt", "c.txt", "d.bin", "none"].map((path) => facts.lineEnds(path));
  assert.deepEqual(ends, ["crlf", "mixed", "lf", null, null]);
  const others = { "bin/run": "a\r\n", "sub/run": "a\n", "x/a [1].sh": "a\r\n", "x/é.sh": "a\r\n" };
  const more = new GitFacts(findRoot(createRepo(t, { files: others })));
  const otherEnds = Object.keys(others).map((path) => more.lineEnds(path));
  assert.deepEqual(otherEnds, ["crlf", "lf", "crlf", "crlf"]);
  assert.deepEqual(facts.ignored(), ["sub/log.txt"]);
  const rule = { file: ".gitignore", line: 1, pattern: "log.txt" };
  assert.deepEqual([...facts.ignoreRules(["sub/log.txt", "c.txt"])][0], ["sub/log.txt", rule]);
  assert.equal(facts.ignoreRules([]).size, 0);
  assert.ok(facts.ignores("dist/cli.js") && facts.ignores("sub/log.txt"));
  assert.ok(!facts.ignores("src/cli.js"));
});

test("git is asked only once if it excludes a path", (t) => {
  const root = createRepo(t, { files: { "a.txt": "a" } });
  const facts = new GitFacts(findRoot(root));
  assert.equal(facts.ignores("dist"), false);
  writeFileSync(join(root, ".gitignore"), "dist\n");
  assert.deepEqual([facts.ignores("dist"), new GitFacts(findRoot(root)).ignores("dist")], [false, true]);
});

test("the target of a link is read, not what it leads to", { skip: process.platform === "win32" }, (t) => {
  const root = createRepo(t, { files: { "a.txt": "secret" } });
  symlinkSync("a.txt", join(root, "link"));
  symlinkSync("/nowhere", join(root, "gone"));
  const facts = new GitFacts(findRoot(root));
  const targets = ["link", "gone", "missing"].map((path) => facts.target(path));
  assert.deepEqual(targets, ["a.txt", "/nowhere", null]);
});
