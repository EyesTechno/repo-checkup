// Helpers for checks about links to a #section of a page.
import { decode, localLinks } from "./link-helpers.js";
import { anchors, links } from "./markdown.js";

// Places of the page that are not in the text.
const PAGE = /^(?:top|readme|user-content-fn.*|:~:.*|)$/i;

// The emoji ⚙️ and ⚙ look the same, but only the first adds a character.
const simple = (name) => name.replace(/\uFE0F/g, "").replace(/^user-content-/, "");

// all-contributors writes a table and a badge, with links such as #infra-name and #contributors-
// that lead nowhere. A change by hand is lost the next time it writes them.
const GENERATED = ["ALL-CONTRIBUTORS-LIST", "ALL-CONTRIBUTORS-BADGE"];

// A function that says if a line is inside of one of those.
function generatedLines(text) {
  const lines = text.split("\n");
  const blocks = GENERATED.map((name) => ({
    first: lines.findIndex((line) => line.includes(`<!-- ${name}:START`)) + 1,
    last: lines.findIndex((line) => line.includes(`<!-- ${name}:END`)) + 1,
  }));
  return (line) => blocks.some(({ first, last }) => first && line > first && line < last);
}

function namesOf(file, cache) {
  if (!cache.has(file.path)) cache.set(file.path, new Set([...anchors(file.text)].map(simple)));
  return cache.get(file.path);
}

// The links of a page to a #section, of the page itself or of another, as { target, line, name, to }.
function sectionLinks(page, { file }) {
  const isGenerated = generatedLines(page.text);
  const own = links(page.text)
    .filter(({ target }) => target.startsWith("#"))
    .filter(({ line }) => !isGenerated(line))
    .map((link) => ({ ...link, to: page }));
  const others = localLinks(page)
    .filter(({ target, path }) => /\.md#/i.test(target) && path !== page.path)
    .map((link) => ({ ...link, to: file(link.path) }));

  return [...own, ...others]
    .map((link) => ({ ...link, name: decode(link.target.slice(link.target.indexOf("#") + 1)) }))
    .filter(({ name, to }) => to?.readable && !PAGE.test(name));
}

const letters = (name) => name.replace(/[^\p{L}\p{N}]/gu, "");

// Lines of the file, as in notes.md#L10-L20.
const LINES = /^l\d+(?:-l\d+)?$/;

// GitHub shows the page and not its lines, unless the link asks for them.
// https://docs.github.com/en/repositories/working-with-files/using-files/getting-permanent-links-to-files
function advice(wanted, names, target) {
  if (LINES.test(wanted)) return `Write it as "${target.replace("#", "?plain=1#")}", so that GitHub shows the lines.`;
  const similar = [...names].find((name) => letters(name) && letters(name) === letters(wanted));
  if (similar) return `Write it as "#${similar}".`;
  return "Use the name GitHub gives to the heading: open the page and copy the link next to it.";
}

// The findings for links of these pages to a #section that is not there. "counts" can
// leave some links out.
export function brokenAnchors(pages, context, counts = () => true) {
  const cache = new Map();
  return pages.flatMap((page) =>
    sectionLinks(page, context)
      .filter(counts)
      .flatMap(({ target, line, name, to }) => {
        const names = namesOf(to, cache);
        const wanted = simple(name.toLowerCase());
        if (names.has(wanted)) return [];
        const place = to === page ? "this page" : to.path;
        const fix = advice(wanted, names, target);
        return [
          {
            file: page.path,
            line,
            message: `The link to "${target}" does not move the page, because ${place} has no section with that name.`,
            fix,
            // Often a whole table of contents is old. A name that is known stays on its own.
            cause: [page.path, to.path, fix],
          },
        ];
      }),
  );
}
