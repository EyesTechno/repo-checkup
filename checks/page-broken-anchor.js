import { brokenAnchors } from "../src/anchor-helpers.js";
import { READMES } from "../src/link-helpers.js";
import { isForWebsite, pagesOf } from "../src/page-helpers.js";
import { websitePages } from "../src/website-helpers.js";

// Some programs that make a website let a page choose the name: "## Title {#name}" or "{: #name}".
const isNamedForWebsite = (name, { text }) => text.includes(`{#${name}`) || text.includes(`{: #${name}`);

export default {
  id: "page-broken-anchor",
  title: "Link to a section that does not exist in the docs or another page",
  severity: "note",
  files: ["**/*.{md,MD}"],
  run(context) {
    // Another check looks at the main READMEs.
    const main = new Set(context.only(READMES).files.map(({ path }) => path));
    const isInWebsite = websitePages(context);
    const others = context.files.filter(({ path }) => !main.has(path) && !isInWebsite(path));
    return brokenAnchors(
      pagesOf(others),
      context,
      ({ name, to }) => !isInWebsite(to.path) && !isForWebsite(to) && !isNamedForWebsite(name, to),
    );
  },
};
