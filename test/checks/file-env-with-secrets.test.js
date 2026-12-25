import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/file-env-with-secrets.js";
import { findings } from "../context.js";

// Made up, and split so that no scanner takes it for a leak.
const VALUE = ["q7Rf2LxV9b", "Tz4KpWc8Nm"].join("");
const found = (text, path = ".env") => findings(check, { [path]: text });

test("values that look real", () => {
  const [finding] = found(`PORT=3000\nAPI_KEY=${VALUE}\nexport DB_PASSWORD="${VALUE}" # main\n`);
  assert.equal(finding.line, 2);
  assert.match(finding.message, /API_KEY, DB_PASSWORD/);
  assert.ok(!JSON.stringify(finding).includes(VALUE.slice(0, 6)), "the value is never shown");
  assert.equal(found(`stripe_secret='${VALUE}'\r\n`, "app/.env.production").length, 1);
});

test("values that are not secrets", () => {
  for (const text of [
    "API_KEY=",
    'API_KEY=""',
    "DB_PASSWORD=postgres",
    "API_KEY=your-api-key-goes-here-1",
    "API_KEY=<the key of the service 1>",
    "API_KEY=${OTHER_KEY_FROM_THE_SYSTEM_1}",
    "AUTH_TOKEN=xxxxxxxxxxxxxxxxxxxx1",
    `API_URL=https://example.com/${VALUE}`,
    `VITE_API_KEY=${VALUE}`,
    `NEXT_PUBLIC_TOKEN=${VALUE}`,
    `TOKEN_ENDPOINT_NAME=${VALUE}`,
    `# API_KEY=${VALUE}`,
  ]) {
    assert.deepEqual(found(text), [], text);
  }
});

test("files that are meant to be shared", () => {
  const text = `API_KEY=${VALUE}`;
  for (const path of [".env.example", ".env.sample", ".env.test", ".env.dist", "test/.env", "env.js"]) {
    assert.deepEqual(found(text, path), [], path);
  }
  assert.deepEqual(found(`###> symfony/framework-bundle ###\nAPP_SECRET=${VALUE}`), []);
});
