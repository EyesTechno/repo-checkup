// What a release publishes. With the folder of an unpacked bundle in BUNDLE, it is that server that starts.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { createRepo } from "./repo.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const BUNDLE = process.env.BUNDLE || ROOT;
const REPOSITORY = "https://github.com/EyesTechno/repo-checkup";

const read = (file, folder = ROOT) => JSON.parse(readFileSync(join(folder, file), "utf8"));
const manifest = read("manifest.json", BUNDLE);

test("the files of a release agree", () => {
  const { name, version, license, engines } = read("package.json");
  const lock = read("package-lock.json");
  const server = read("server.json");
  assert.equal(server.packages.length, 1);
  const [bundle] = server.packages;

  for (const each of [lock, lock.packages[""], manifest, server, bundle]) assert.equal(each.version, version);
  assert.equal(manifest.name, name);
  assert.equal(manifest.license, license);
  assert.equal(manifest.compatibility.runtimes.node, engines.node);
  // The registry tells capital letters apart, and takes 100 characters at most.
  assert.equal(server.name, `io.github.EyesTechno/${name}`);
  assert.equal(server.description, manifest.description);
  assert.ok(server.description.length <= 100);
  assert.equal(server.repository.url, REPOSITORY);
  assert.equal(bundle.identifier, `${REPOSITORY}/releases/download/v${version}/${name}.mcpb`);

  const [folder] = bundle.packageArguments;
  const { folders } = manifest.user_config;
  assert.deepEqual([folder.isRequired, folder.isRepeated], [folders.required, folders.multiple]);
});

test("the server starts as the manifest says, with the folders that are chosen", async (t) => {
  const messy = createRepo(t, { fixture: "messy" });
  const tidy = createRepo(t, { fixture: "tidy" });
  const { command, args } = manifest.server.mcp_config;
  const given = args.flatMap((arg) =>
    arg === "${user_config.folders}" ? [messy, tidy] : arg.replace("${__dirname}", BUNDLE),
  );
  const client = new Client({ name: "test", version: "1.0.0" });
  await client.connect(new StdioClientTransport({ command, args: given }));
  t.after(() => client.close());

  assert.equal(client.getServerVersion().version, manifest.version);
  const { tools } = await client.listTools();
  assert.deepEqual(
    tools.map(({ name }) => name),
    manifest.tools.map(({ name }) => name),
  );
  const call = (name, args) => client.callTool({ name, arguments: args });
  assert.equal((await call("check_repository", {})).structuredContent.total, 4);
  assert.equal((await call("check_repository", { folder: tidy })).structuredContent.total, 0);
  const { content } = await call("explain_check", { check: "readme-broken-link" });
  assert.equal(content[0].text, readFileSync(join(ROOT, "docs/checks/readme-broken-link.md"), "utf8"));
});
