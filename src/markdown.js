// Helpers for checks about Markdown files.

const blank = (text) => text.replace(/[^\n]/g, " ");

const FENCE = /^((?:\s|>|[-*+]\s|\d+[.)]\s)*)(`{3,}|~{3,})(.*)/;

// If a mark can close a block. One with 4 more spaces than the first is text.
const closes = (open, before, fence, after) =>
  fence.startsWith(open.fence) &&
  !after.trim() &&
  (open.before.includes(">") ? /^[\s>]*$/ : /^\s*$/).test(before) &&
  before.length <= open.before.length + 3;

// The blocks of code between fences:
// - fence: the mark that opens it, such as ```
// - language: what comes after the mark, in lower case
// - line and end: the lines of the marks; end is null if it is never closed
// - lines: what is inside, as { text, line }
// - nested: if it is in a list, in a quote or indented
export function codeBlocks(text) {
  const blocks = [];
  let open = null;
  let hidden = false;
  text.split(/\r?\n/).forEach((content, i) => {
    const line = i + 1;
    // A comment that starts a line lasts until -->, and a mark in it is only text.
    if (!open && (hidden || /^ {0,3}<!--/.test(content))) {
      hidden = !content.includes("-->");
      return;
    }
    const [, before, fence, after] = FENCE.exec(content) ?? [];
    if (open) {
      if (fence && closes(open, before, fence, after)) {
        open.block.end = line;
        open = null;
      } else {
        open.block.lines.push({ text: content, line });
      }
    } else if (fence && !after.includes("`")) {
      const language = /[^\s{,]*/.exec(after.trim())[0].toLowerCase();
      open = { before, fence, block: { fence, language, line, end: null, lines: [], nested: before !== "" } };
      blocks.push(open.block);
    }
  });
  return blocks;
}

// Such as `npm test`, in one paragraph.
const CODE = /(?<!`)(?<mark>`+)(?!`)(?:(?!\n\s*\n)[\s\S])*?(?<!`)\k<mark>(?!`)/g;
const COMMENT = /<!--[\s\S]*?(?:-->|$)/;
const CODE_OR_COMMENT = new RegExp(`${CODE.source}|${COMMENT.source}`, "g");

// The same text with blocks of code and comments replaced by spaces. In `<!--`, the mark is only text.
export function withoutBlocks(text) {
  const lines = text.split("\n");
  for (const { line, end } of codeBlocks(text)) {
    for (let i = line - 1; i < (end ?? lines.length); i++) lines[i] = blank(lines[i]);
  }
  return lines.join("\n").replace(CODE_OR_COMMENT, (found) => (found.startsWith("`") ? found : blank(found)));
}

// The same text with code and comments replaced by spaces, so that positions
// and lines do not change.
export function withoutCode(text) {
  return withoutBlocks(text).replace(CODE, blank);
}

const LINKS = [
  // [text](target) and ![text](target), but not \[text\](target)
  /(?<!\\)\]\(\s*(<[^<>\n]*>|[^\s()<>]+(?:\([^\s()]*\)[^\s()]*)*)(?=\s*\)|\s+["'(])/g,
  // [name]: target, but not the footnote [^name]: text
  /^ {0,3}\[(?!\^)[^\]\n]+\]:\s*(<[^<>\n]*>|\S+)(?=[ \t\r]*$|[ \t]+["'(])/gm,
  // <img src="target"> and <a href="target">
  /<(?:img|a|source)\s[^>]{0,2000}?\b(?:src|href)\s*=\s*["']([^"']*)["']/gi,
];

// In Markdown \_ is the same as _, but in HTML it is not.
const withoutEscapes = (target) => target.replace(/\\([!-/:-@[-`{-~])/g, "$1");

const DEFINITION = /^ {0,3}\[([^\]\n]+)\]:/;
const nameOf = (text) => text.trim().replace(/\s+/g, " ").toLowerCase();

// The names that a text uses in [name] or [text][name]. Without a use, the page
// does not show the link of a [name]: target.
function usedNames(prose) {
  const rest = prose.replace(new RegExp(DEFINITION, "gm"), "");
  // A name inside code is only spaces now, so nobody knows if it is used.
  return new Set(["", ...[...rest.matchAll(/\[([^[\]]+)\]/g)].map((match) => nameOf(match[1]))]);
}

// The targets of the links and images, as { target, line }.
export function links(text) {
  const prose = withoutCode(text);
  const used = usedNames(prose);
  const isShown = ([match]) => !DEFINITION.test(match) || used.has(nameOf(DEFINITION.exec(match)[1]));
  return LINKS.flatMap((pattern) => {
    // The matches are in order, so each line is counted only once.
    let line = 1;
    let from = 0;
    return [...prose.matchAll(pattern)].filter(isShown).map((match) => {
      const start = match.index + match[0].lastIndexOf(match[1]);
      line += prose.slice(from, start).split("\n").length - 1;
      from = start;
      const target = match[1].replace(/^<(.*)>$/, "$1").trim();
      return { target: match[0].startsWith("<") ? target : withoutEscapes(target), line };
    });
  });
}

const HEADINGS = [
  // # Title, also inside lists and quotes
  /^(?:[ \t>]|[-*+][ \t]|\d+[.)][ \t])*#{1,6}[ \t]+(.*?)(?:[ \t]+#+)?[ \t\r]*$/gm,
  // Title, underlined with === or ---
  /^(?:[ \t>])*(\S.*)\r?\n[ \t>]*(?:=+|-+)[ \t\r]*$/gm,
];
const HTML_HEADING = /<h[1-6]\b[^>]{0,2000}>([\s\S]{0,2000}?)<\/h[1-6]\s*>/gi;

// No title is this long. Without a limit here and in the expressions about HTML,
// a file made on purpose could take minutes.
const LONG_LINE = /^.{2001,}$/gm;

const ENTITIES = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&nbsp;": "\u00a0" };

const PUNCTUATION = /[^\p{L}\p{M}\p{N}\p{Pc}\- ]/gu;

// Such as <b> or </a>. In <file_name> there is a "_", so it is not a tag and GitHub shows it.
// https://spec.commonmark.org/0.31.2/#tag-name
const TAG = /<\/?[a-z][a-z0-9-]*(?=[\s/>])[^>]*>/gi;

// The text of a heading as the reader sees it. What is inside code is not markup.
const plain = (title) =>
  title
    .replace(/(`+)(.+?)\1/g, (_, mark, code) => code.replace(PUNCTUATION, ""))
    .replace(/!\[[^\]]*\](?:\([^)]*\)|\[[^\]]*\])/g, "")
    .replace(/\[((?:[^[\]]|\[[^\]]*\])*)\](?:\([^)]*\)|\[[^\]]*\])/g, "$1")
    .replace(TAG, "")
    .replace(/&(?:#\d+|#x[\da-f]+|\w+);/gi, (entity) => ENTITIES[entity.toLowerCase()] ?? "")
    .trim();

// Lower case, no punctuation, and a hyphen for each space.
const slug = (title) => title.toLowerCase().replace(PUNCTUATION, "").replace(/ /g, "-");

// The names that a #link to this text can use, in lower case: those GitHub
// gives to the headings, and the id and name attributes. When it is not clear
// how GitHub reads a title, it has all the possible names.
export function anchors(text) {
  const body = withoutBlocks(text);
  const names = new Set();
  const times = new Map();

  const short = body.replace(LONG_LINE, "");
  const titles = [
    ...HEADINGS.flatMap((pattern) => [...short.matchAll(pattern)]),
    ...body.matchAll(HTML_HEADING),
  ];
  for (const [, title] of titles) {
    const seen = plain(title);
    const forms = [
      seen,
      seen.replace(/\s+/g, " "),
      seen.replace(/(?<![\p{L}\p{N}])_+|_+(?![\p{L}\p{N}])/gu, ""),
    ];
    for (const name of new Set(forms.map(slug))) {
      const count = times.get(name) ?? 0;
      times.set(name, count + 1);
      names.add(count ? `${name}-${count}` : name);
    }
  }
  for (const [, name] of body.matchAll(/<[a-z][^>]{0,2000}?\s(?:id|name)\s*=\s*["']?([^"'\s>]+)/gi)) {
    names.add(name.toLowerCase());
  }
  return names;
}
