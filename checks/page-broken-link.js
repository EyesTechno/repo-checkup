import { brokenLinks, localLinks, pathFromAbove } from "../src/link-helpers.js";
import { isBuilt, pagesOf } from "../src/page-helpers.js";
import { websitePages } from "../src/website-helpers.js";

// Other checks look at these.
const README = /(^|\/)readme\.md$/i;
const COMMUNITY = /^(?:\.github\/)?(?:contributing|security|support|code_of_conduct|governance)\.md$/i;

// A file such as guide.md or img/a.png. Without an ending, or with .html, it can be a page of a website.
const FILE = /\.(?!html?$)[a-z][a-z0-9]{0,4}$/i;

const isFile = ({ target, path }, { ignores }) =>
  !target.startsWith("/") && FILE.test(path) && !isBuilt(path) && !ignores(path);

// With fewer links than this, it can happen by chance that none of them works.
const ENOUGH = 3;

// If no link of a page works, neither from its folder nor from one above. Then a program copies
// the page to another folder, or includes it in another page.
function isForAnotherFolder(file, { has }) {
  const links = localLinks(file);
  return links.length >= ENOUGH && !links.some((link) => has(link.path) || pathFromAbove(file, link, has));
}

export default {
  id: "page-broken-link",
  title: "Link to a file that does not exist in the docs or another page",
  severity: "note",
  files: ["**/*.{md,MD}"],
  run(context) {
    const isInWebsite = websitePages(context);
    const others = context.files.filter(
      ({ path }) => !README.test(path) && !COMMUNITY.test(path) && !isInWebsite(path),
    );
    return pagesOf(others)
      .filter((file) => !isForAnotherFolder(file, context))
      .flatMap((file) => brokenLinks(file, context, (link) => isFile(link, context)));
  },
};
