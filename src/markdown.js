// Helpers for checks about Markdown files.

const blank = (text) => text.replace(/[^\n]/g, " ");

// The same text with code and comments replaced by spaces, so that positions
// and lines do not change.
export function withoutCode(text) {
  let fence = null;
  const lines = text.split("\n").map((line) => {
    const mark = /^(?:\s|>|[-*+]\s|\d+[.)]\s)*(`{3,}|~{3,})(.*)/.exec(line);
    if (fence) {
      const closes = mark && mark[1].startsWith(fence) && !mark[2].trim();
      if (closes) fence = null;
      return blank(line);
    }
    if (mark && !mark[2].includes("`")) {
      fence = mark[1];
      return blank(line);
    }
    return line;
  });
  return lines
    .join("\n")
    .replace(/<!--[\s\S]*?(-->|$)/g, blank)
    .replace(/(?<!`)(`+)(?!`)(?:(?!\n\s*\n)[\s\S])*?(?<!`)\1(?!`)/g, blank);
}

const LINKS = [
  // [text](target) and ![text](target)
  /\]\(\s*(<[^<>\n]*>|[^\s()<>]+(?:\([^\s()]*\)[^\s()]*)*)(?=\s*\)|\s+["'(])/g,
  // [name]: target, but not the footnote [^name]: text
  /^ {0,3}\[(?!\^)[^\]\n]+\]:\s*(<[^<>\n]*>|\S+)(?=[ \t\r]*$|[ \t]+["'(])/gm,
  // <img src="target"> and <a href="target">
  /<(?:img|a|source)\s[^>]*?\b(?:src|href)\s*=\s*["']([^"']*)["']/gi,
];

// The targets of the links and images, as { target, line }.
export function links(text) {
  const prose = withoutCode(text);
  return LINKS.flatMap((pattern) =>
    [...prose.matchAll(pattern)].map((match) => ({
      target: match[1].replace(/^<(.*)>$/, "$1").trim(),
      line: prose.slice(0, match.index + match[0].lastIndexOf(match[1])).split("\n").length,
    })),
  );
}
