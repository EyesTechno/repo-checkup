import { crc32 } from "node:zlib";
import { isTest } from "./path-helpers.js";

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

// Examples repeat characters or say that they are examples.
const looksRandom = (value) =>
  new Set(value).size >= 12 &&
  !/(.)\1{4}|example|sample|dummy|fake|placeholder|your|123456|abcdef/i.test(value);

// The secrets that have a known format. "pattern" finds the whole token, or the
// value in its first group; with "block", the value goes on in the next lines.
export const SECRETS = [
  { name: "a GitHub token", pattern: /\bgh[pousr]_[A-Za-z0-9]{36}\b/g, isReal: hasChecksum },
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
    skip: (path) =>
      isTest(path) || /(^|\/)([\w.-]+[_.-](?:tests?|e2e)|examples?|samples?|docs?)\/|(^|\/)tests?\.\w+$/i.test(path),
  },
];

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
