import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/readme-unknown-npm-script.js";
import { findings, lines } from "../context.js";

const app = { private: true, scripts: { build: "tsc", "test:unit": "node --test" } };
const of = (readme, manifest = app, more = {}) =>
  findings(check, { "package.json": JSON.stringify(manifest), "README.md": readme, ...more });
const code = (command, language = "bash") => `# App\n\n\`\`\`${language}\n${command}\n\`\`\`\n`;

test("scripts that are not there", () => {
  const [{ line, message, fix }] = of(code("npm install\nnpm run dev"));
  assert.equal(line, 5);
  assert.match(message, /"npm run dev" fails/);
  assert.match(fix, /build, test:unit/);
  assert.equal(of(code("$ npm install && npm run dev", "console")).length, 1);
  assert.deepEqual(
    lines(check, { "package.json": JSON.stringify(app), "README.md": code("npm run test") }),
    [4],
  );
});

test("in a package for others, only the sections about working on it", () => {
  const library = { scripts: { build: "tsc" } };
  assert.deepEqual(of(code("npm run dev"), library), []);
  assert.equal(of(`${code("npm i")}\n## Development\n\n${code("npm run dev").slice(7)}`, library).length, 1);
});

test("commands that work, or that are for something else", () => {
  const commands = [
    "npm run build",
    "npm run test:unit -- --watch",
    "npm run",
    "npm run env",
    "npm run test:<name>",
    "npm run test:$NAME",
    "npm run dev --if-present",
    "npm run dev --prefix web",
    "npm run dev -w web",
    "pnpm run --filter web dev",
    "pnpm run dev --filter web",
    "cd web\nnpm run dev",
    "npx create-app my-app\nnpm run dev",
    "yarn run eslint",
    "# npm run dev",
  ];
  for (const command of commands) assert.deepEqual(of(code(command)), [], command);
  assert.deepEqual(of("Use `npm run dev`.\n"), [], "only blocks of code");
  assert.deepEqual(of(code("npm run dev", "js")), []);
  assert.deepEqual(of(`${code('{ "scripts": { "dev": "app" } }', "json")}\n${code("npm run dev")}`), []);
});

test("repositories where it is not clear", () => {
  assert.deepEqual(of(code("npm run dev"), { private: true }), []);
  assert.deepEqual(of(code("npm run dev"), { ...app, workspaces: ["packages/*"] }), []);
  assert.deepEqual(of(code("npm run dev"), app, { "pnpm-workspace.yaml": "" }), []);
  assert.deepEqual(findings(check, { "README.md": code("npm run dev") }), []);
});
