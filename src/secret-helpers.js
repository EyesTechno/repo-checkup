import { X509Certificate } from "node:crypto";
import { crc32 } from "node:zlib";
import { folderOf, isTest } from "./path-helpers.js";

const DIGITS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

// GitHub and npm tokens end with a checksum, which tells real ones from examples.
function hasChecksum(token) {
  const body = token.slice(token.indexOf("_") + 1);
  let rest = crc32(body.slice(0, 30));
  let sum = "";
  while (sum.length < 6) {
    sum = DIGITS[rest % 62] + sum;
    rest = Math.floor(rest / 62);
  }
  return body.slice(30) === sum;
}

// The token of an installed GitHub App expires after an hour, so nobody can use one that is in a file.
// https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-an-installation-access-token-for-a-github-app
const isLasting = (token) => !token.startsWith("ghs_");

// Examples repeat characters or say that they are examples.
const looksRandom = (value) =>
  new Set(value).size >= 12 &&
  !/(.)\1{4}|example|sample|dummy|fake|placeholder|your|123456|abcdef/i.test(value);

// Files for tests that isTest does not know, examples and texts. Not "dev": infra/dev/id_rsa can open
// a real server, and saying nothing about it is worse than a finding too many.
const EXAMPLES =
  /(^|\/)([\w.-]+[_.-](?:tests?|e2e)|examples?|samples?|docs?)\/|(^|\/)tests?\.\w+$|\.(?:mdx?|markdoc|rst|adoc)$/i;

// The secrets that have a known format. "pattern" finds the whole token, or the
// value in its first group; with "block", the value goes on in the next lines.
export const SECRETS = [
  {
    name: "a GitHub token",
    pattern: /\bgh[pousr]_[A-Za-z0-9]{36}\b/g,
    isReal: (token) => isLasting(token) && hasChecksum(token),
  },
  { name: "a GitHub token", pattern: /\bgithub_pat_[A-Za-z0-9]{22}_[A-Za-z0-9]{59}\b/g, isReal: looksRandom },
  { name: "an npm token", pattern: /\bnpm_[A-Za-z0-9]{36}\b/g, isReal: hasChecksum },
  { name: "a GitLab token", pattern: /\bglpat-[\w-]{20}(?![\w-])/g, isReal: looksRandom },
  { name: "a Slack token", pattern: /\bxox[bpars]-\d{10,}-\d{10,}-[A-Za-z0-9-]{20,}/g, isReal: looksRandom },
  { name: "a live Stripe key", pattern: /\b[sr]k_live_[A-Za-z0-9]{24,}\b/g, isReal: looksRandom },
  {
    name: "an AWS secret key",
    pattern: /aws_secret_access_key["']?\s*[=:]\s*["']?([A-Za-z0-9/+]{40})(?![A-Za-z0-9/+=])/gi,
    isReal: looksRandom,
  },
  {
    name: "a private key",
    block: true,
    pattern: /-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----(?:\\r|\\n|\s)*([A-Za-z0-9+/=]{40,})/g,
    isReal: looksRandom,
    // Tests and examples often need a key that protects nothing.
    skip: (path) => isTest(path) || EXAMPLES.test(path),
  },
];

// No authority signs a certificate for these names, so it is only for development.
// https://www.rfc-editor.org/rfc/rfc2606
const LOCAL_NAME =
  /(?:DNS:|CN=)(?:[^\s,]+\.)?(?:localhost|test|invalid|example(?:\.(?:com|net|org))?)(?=,|\s|$)/;

function isLocal({ path, text }) {
  if (!/\.(?:crt|cer|cert|pem)$/i.test(path) || !text.includes("-----BEGIN CERTIFICATE-----")) return false;
  try {
    const { subject, subjectAltName } = new X509Certificate(text);
    return LOCAL_NAME.test(`${subjectAltName ?? ""}\n${subject ?? ""}`);
  } catch {
    return false;
  }
}

// In Rust the unit tests are at the end of the same file.
const inRustTest = ({ path, text }, index) =>
  path.endsWith(".rs") && /#\[(?:cfg\()?test\b/.test(text.slice(0, index));

// If a private key protects nothing, because it is for a test or a local server.
export const isHarmless = (file, index, { paths, file: open }) =>
  inRustTest(file, index) ||
  paths.some((path) => folderOf(path) === folderOf(file.path) && open(path) && isLocal(open(path)));

// The same expressions, also inside a longer word and up to the end of a block.
const HIDDEN = SECRETS.map(({ pattern, block }) => {
  const source = pattern.source.replace(/^\\b|\\b$/g, "");
  return new RegExp(block ? `${source}[\\s\\S]*?(?=-----END|$)` : source, pattern.flags);
});

// The same text with the known formats hidden. Names and paths of the repository go
// into the messages, and a token can be one of them. It does not matter if the token
// looks real, because a message can have it in another form, such as in lower case.
export function hideSecrets(text) {
  return HIDDEN.reduce(
    (shown, pattern) =>
      shown.replace(pattern, (match, value) => {
        // Without a group, the match is a token, and it starts with ghp_, npm_ or similar.
        const start = typeof value === "string" ? match.indexOf(value) : 4;
        return `${match.slice(0, start)}***`;
      }),
    text,
  );
}
