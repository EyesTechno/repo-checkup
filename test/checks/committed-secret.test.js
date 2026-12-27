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
  assert.equal(found(`ghu_${BODY}${sum}`).length, 1);
  assert.deepEqual(found(`ghs_${BODY}${sum}`), [], "it expired an hour after it was made");
  assert.equal(hideSecrets(`x-ghs_${BODY}${sum}.md`), "x-ghs_***.md", "but its value is not shown either");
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
    "guide/tls.md",
    "content/guide/tls.markdoc",
    "src/nginx/t/client.json",
  ]) {
    assert.deepEqual(found(key, path), [], path);
  }
  assert.equal(found(key, "latest/key.pem").length, 1);
  assert.equal(found(key, "testimonials/key.pem").length, 1);
  assert.equal(found(`glpat-${RANDOM.slice(0, 20)}`, "test/a.js").length, 1);
});

test("a key in a folder called dev can be the one of a real server", () => {
  const key = `${KEY}\n${RANDOM}${RANDOM}\n`;
  for (const path of ["environments/dev/id_rsa", "infra/dev/tls.pem", "development/server.key"])
    assert.equal(found(key, path).length, 1, path);
});

// Made for these tests. The keys were not kept.
const LOCALHOST = [
  "-----BEGIN CERTIFICATE-----",
  "MIIBfzCCASWgAwIBAgIUBaYE6wCBFg6e5y5UnapgjXEQlJ4wCgYIKoZIzj0EAwIw",
  "FDESMBAGA1UEAwwJbG9jYWxob3N0MCAXDTI2MTIyNjA2MTE1OVoYDzIxMjYxMjAy",
  "MDYxMTU5WjAUMRIwEAYDVQQDDAlsb2NhbGhvc3QwWTATBgcqhkjOPQIBBggqhkjO",
  "PQMBBwNCAAQaFtfiISCfn/ZDVhNLbHrQCNNhl0mmhlPP1UXiP4w2SInPwqvsMQge",
  "bvbIVzoEutbFQ+arlvSbBJDAtg382GbCo1MwUTAdBgNVHQ4EFgQUFTxeDiZo6ARt",
  "vgzYHcbmL4mpPhYwHwYDVR0jBBgwFoAUFTxeDiZo6ARtvgzYHcbmL4mpPhYwDwYD",
  "VR0TAQH/BAUwAwEB/zAKBggqhkjOPQQDAgNIADBFAiAG1EkhBhTJPTzjW3YPfZCx",
  "meb8izVc9B1NMOB+aGng5AIhAPbr/yknG9RoyFB8bZI/YWbnihuMKBBctWRQlBjj",
  "MuML",
  "-----END CERTIFICATE-----",
].join("\n");
const WEBSITE = [
  "-----BEGIN CERTIFICATE-----",
  "MIIBjjCCATOgAwIBAgIUUyHcEC7agVqbV5+WJw6Wyr9d3I8wCgYIKoZIzj0EAwIw",
  "GzEZMBcGA1UEAwwQc2hvcC5ub3doZXJlLmRldjAgFw0yNjEyMjYwNjEyMTRaGA8y",
  "MTI2MTIwMjA2MTIxNFowGzEZMBcGA1UEAwwQc2hvcC5ub3doZXJlLmRldjBZMBMG",
  "ByqGSM49AgEGCCqGSM49AwEHA0IABOSxCMc/yvMjPNkUe5An/LSm52WAMdTBh1vu",
  "jzUULeObO9hHjr+CdOaMeT2OoKkGyAJ/NNsC8QOMRfFly9DryDyjUzBRMB0GA1Ud",
  "DgQWBBTyU0A5mPBqx4vJO/YknTmXaY1cATAfBgNVHSMEGDAWgBTyU0A5mPBqx4vJ",
  "O/YknTmXaY1cATAPBgNVHRMBAf8EBTADAQH/MAoGCCqGSM49BAMCA0kAMEYCIQDo",
  "ZHynK1HvBj5JYUD/cDTHQfT7v0fmwWi3htVVpyMspAIhAKobp0hW7NWRLuBSV7M5",
  "hx5AUOMEXCp93oBzjdO/OLrt",
  "-----END CERTIFICATE-----",
].join("\n");

test("keys of a server that is only for development", () => {
  const key = `${KEY}\n${RANDOM}${RANDOM}\n`;
  const next = (certificate) => findings(check, { "certs/server.key": key, "certs/server.crt": certificate });
  assert.deepEqual(next(LOCALHOST), []);
  assert.equal(next(WEBSITE).length, 1);
  assert.equal(next(LOCALHOST.slice(0, 90)).length, 1, "not a valid certificate");
  assert.equal(findings(check, { "server.key": key, "certs/server.crt": LOCALHOST }).length, 1);
});

test("unit tests in Rust", () => {
  const key = `let key = "${KEY}\n${RANDOM}${RANDOM}\n";`;
  assert.deepEqual(found(`fn a() {}\n\n#[test]\nfn b() {\n${key}\n}`, "src/pem.rs"), []);
  assert.deepEqual(found(`#[cfg(test)]\nmod tests {\n${key}\n}`, "src/pem.rs"), []);
  assert.equal(found(`fn a() {\n${key}\n}\n#[test]\nfn b() {}`, "src/pem.rs").length, 1);
});
