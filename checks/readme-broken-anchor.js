import { decode, localLinks, READMES } from "../src/link-helpers.js";
import { anchors, links } from "../src/markdown.js";

// Places of the page that are not in the text.
const PAGE = /^(?:top|readme|user-content-fn.*|:~:.*|)$/i;

// The emoji ⚙️ and ⚙ look the same, but only the first adds a character.
const simple = (name) => name.replace(/\uFE0F/g, "").replace(/^user-content-/, "");

function namesOf(file, cache) {
  if (!cache.has(file.path)) cache.set(file.path, new Set([...anchors(file.text)].map(simple)));
  return cache.get(file.path);
}

function check(readme, { file }, cache) {
  const own = links(readme.text)
    .filter(({ target }) => target.startsWith("#"))
    .map((link) => ({ ...link, to: readme }));
  const others = localLinks(readme)
    .filter(({ target, path }) => /\.md#/i.test(target) && path !== readme.path)
    .map((link) => ({ ...link, to: file(link.path) }));

  return [...own, ...others].flatMap(({ target, line, to }) => {
    const name = decode(target.slice(target.indexOf("#") + 1));
    if (!to?.readable || PAGE.test(name)) return [];
    const names = namesOf(to, cache);
    const wanted = simple(name.toLowerCase());
    if (names.has(wanted)) return [];
    const letters = (text) => text.replace(/[^\p{L}\p{N}]/gu, "");
    const similar = [...names].find((other) => letters(other) && letters(other) === letters(wanted));
    return [
      {
        file: readme.path,
        line,
        message: `The link to "${target}" does not move the page, because ${to === readme ? "the README" : to.path} has no section with that name.`,
        fix: similar
          ? `Write it as "#${similar}".`
          : "Use the name GitHub gives to the heading: open the page and copy the link next to it.",
      },
    ];
  });
}

export default {
  id: "readme-broken-anchor",
  title: "README link to a section that does not exist",
  severity: "warning",
  files: READMES,
  run(context) {
    const cache = new Map();
    return context.files.flatMap((file) => check(file, context, cache));
  },
};
