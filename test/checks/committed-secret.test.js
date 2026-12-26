import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/committed-secret.js";
import { hideSecrets } from "../../src/secret-helpers.js";
import { findings } from "../context.js";

// Built here so that no scanner takes this file for a leak. The checksums are
// right, but the tokens are made up.
const BODY = "Zk3vQ9sLw7RtYp2XbN8mHc4JfD6gTa";
const GITHUB = `ghp_${BODY}`;
const RANDOM = "q7Rf2LxV9bTz4KpWc8NmJ5hYs3Gd6AeUoQiZtBvX";
const KEY = ["-----BEGIN ", "PRIVATE KEY-----"].join("");

const found = (text, path = "src/config.js") => findings(check, { [path]: text });

test("tokens with a checksum", async () => {
  const { crc32 } = await import("node:zlib");
  const digits = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
  let sum = "";
  for (let rest = crc32(BODY), i = 0; i < 6; i++, rest = Math.floor(rest / 62)) sum = digits[rest % 62] + sum;
  assert.equal(found(`a\nconst token = "${GITHUB}${sum}"`)[0]?.line, 2);
  assert.equal(found(`npm_${BODY}${sum}`)[0]?.message, "This looks like an npm token.");
  assert.deepEqual(found(`${GITHUB}000000`), [], "wrong checksum");
});

test("other tokens and keys", () => {
  const texts = [
    ["github", "pat", RANDOM.slice(0, 22), (RANDOM + RANDOM).slice(0, 59)].join("_"),
    `glpat-${RANDOM.slice(0, 20)}`,
    ["xoxb", "2847561930", "5839201746", RANDOM.slice(0, 24)].join("-"),
    ["sk", "live", RANDOM.slice(0, 24)].join("_"),
    `aws_secret_access_key = ${RANDOM}`,
    `"AWS_SECRET_ACCESS_KEY": "${RANDOM}"`,
    `${KEY}\n${RANDOM}${RANDOM}\n`,
    `"${KEY}\\n${RANDOM}${RANDOM}\\n"`,
  ];
  for (const text of texts) {
    const all = found(text);
    assert.equal(all.length, 1, text.slice(0, 8));
    assert.ok(!JSON.stringify(all).includes(RANDOM.slice(0, 10)), "the value is never shown");
  }
});

test("values are hidden, and what is around them is not", () => {
  assert.equal(hideSecrets(`aws_secret_access_key = ${RANDOM}, b`), "aws_secret_access_key = ***, b");
  assert.equal(hideSecrets(`a ${KEY}\n${RANDOM}${RANDOM}\n${RANDOM}\n-----END`), `a ${KEY}\n***-----END`);
  assert.equal(hideSecrets(`x-${GITHUB}abcdef.md`), "x-ghp_***.md");
  assert.equal(hideSecrets("docs/ghp_notes.md sk_live_mode"), "docs/ghp_notes.md sk_live_mode");
});

test("examples are not secrets", () => {
  for (const text of [
    `ghp_${"x".repeat(36)}`,
    `glpat-${"x".repeat(20)}`,
    ["sk", "test", RANDOM.slice(0, 24)].join("_"),
    "aws_secret_access_key = wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
    "aws_secret_access_key = ${{ secrets.AWS_SECRET_ACCESS_KEY }}",
    `${KEY}\n...\n`,
    `if (text.startsWith("${KEY}"))`,
  ]) {
    assert.deepEqual(found(text), [], text);
  }
});

test("keys made for tests are fine, tokens are not", () => {
  const key = `${KEY}\n${RANDOM}${RANDOM}\n`;
  for (const path of [
    "test/fixtures/key.pem",
    "crates/flow-e2e/data/key.pem",
    "integration_tests/key.pem",
    "src/tls.test.js",
    "lib/__tests__/a.js",
    "packages/tls/test.js",
    "scripts/test-environments/login/config.yml",
  ]) {
    assert.deepEqual(found(key, path), [], path);
  }
  assert.equal(found(key, "latest/key.pem").length, 1);
  assert.equal(found(key, "testimonials/key.pem").length, 1);
  assert.equal(found(`glpat-${RANDOM.slice(0, 20)}`, "test/a.js").length, 1);
});
