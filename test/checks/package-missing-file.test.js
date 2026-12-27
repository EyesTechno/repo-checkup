import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/package-missing-file.js";
import { findings } from "../context.js";

const found = (manifest, files = {}, ignores) =>
  findings(check, { "package.json": JSON.stringify(manifest, null, 2), ...files }, [], ignores);

const script = (text, files, ignores) => found({ scripts: { go: text } }, files, ignores);

test("commands that lead nowhere", () => {
  assert.match(found({ bin: "cli.js" })[0].message, /command leads to "cli\.js"/);
  assert.equal(found({ name: "x", bin: { a: "./a.js", b: "b.js" } }, { "a.js": "" })[0].line, 5);
});

test("scripts that run a file that is not there", () => {
  assert.match(script("node scripts/build.js")[0].message, /"go" runs "scripts\/build\.js"/);
  assert.equal(script("eslint . && node --no-warnings ./run.mjs --fast").length, 1);
  assert.equal(script("NODE_ENV=test node a.js; node b.js", { "a.js": "" }).length, 1);
});

test("scripts that are turned off", () => {
  assert.deepEqual(found({ scripts: { "_old:build": "node gone.js" } }), []);
});

test("scripts of a folder that is not there are one finding", () => {
  const scripts = { a: "node dev/a.js", b: "node dev/b.js", c: "node c.js" };
  const all = found({ scripts });
  assert.deepEqual(
    all.map(({ line }) => line),
    [3, 5],
  );
  assert.match(all[0].message, /"dev\/a\.js".* The same happens in line 4\.$/);
});

test("files that exist, in the folder of the package", () => {
  assert.deepEqual(script("node scripts/build.js", { "scripts/build.js": "" }), []);
  const nested = { "app/package.json": '{ "bin": "cli", "scripts": { "a": "node ../a.js" } }' };
  assert.deepEqual(findings(check, { ...nested, "app/cli.js": "", "a.js": "" }), []);
});

test("packages that npm or Bower installed, but not the ones in a folder that can be of the project", () => {
  const inFolder = (folder) => findings(check, { [`${folder}/package.json`]: '{ "bin": "a.js" }' });
  for (const folder of ["node_modules/a", "ui/bower_components/a"]) assert.deepEqual(inFolder(folder), [], folder);
  for (const folder of ["apps/vendor", "packages/external", "deps/a"])
    assert.equal(inFolder(folder).length, 1, folder);
});

test("files that a build creates", () => {
  assert.deepEqual(script("tsc && node dist/a.js"), []);
  assert.deepEqual(script("tsc && node a.js", { "a.ts": "" }), []);
  assert.deepEqual(
    script("node made/a.js", {}, (path) => path === "made/a.js"),
    [],
  );
});

test("what is not clear is left out", () => {
  for (const text of [
    "cd app && node a.js",
    "node ../a.js",
    "node -r ./setup.js",
    "node -e 'a.js'",
    "node node_modules/x/a.js",
    "node $FILE.js",
    "node 'src/*.js'",
    "nodemon a.js",
    "node --test",
    "docker run node node a.js",
  ]) {
    assert.deepEqual(script(text), [], text);
  }
  assert.deepEqual(found({ main: "index.js" }), []);
  assert.deepEqual(findings(check, { "test/package.json": '{ "bin": "a.js" }', "package.json": "{" }), []);
});

test("packages that are put together in another folder", () => {
  // As in the packages of angular/angular.
  const bin = "./bundles/cli.js";
  assert.deepEqual(found({ bin, exports: { ".": { types: "./index.d.ts", default: "./bundles/index.js" } } }), []);
  assert.deepEqual(found({ bin, exports: "./bundles/index.js" }), []);
  assert.equal(found({ bin, exports: "./index.js" }, { "index.js": "" }).length, 1);
  assert.equal(found({ bin, exports: { ".": "./dist/index.js", "./*": "./lib/*" } }).length, 1);
  const manifest = { exports: "./bundles/index.js", scripts: { go: "node no.js" } };
  assert.equal(found(manifest).length, 1, "its scripts run here");
});
