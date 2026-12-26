import { brokenLinks, READMES } from "../src/link-helpers.js";
import { isBuilt, isFromElsewhere } from "../src/page-helpers.js";
import { isTest } from "../src/path-helpers.js";

// Often the pages of a website, with other paths.
const DOCS = /(^|\/)docs?\//i;

// The tools that make docs from code link to its names, such as a::B or macro@a.
const CODE_NAME = /::|^\w+@\w+$/;

// /guide can be a page of a website. It is a path if the repository has that folder.
function isWebsitePage(target, has) {
  const [, first] = target.split("/");
  return target.startsWith("/") && !has(first);
}

const isPath = ({ target, path }, { has }) =>
  !CODE_NAME.test(target) && !isBuilt(path) && !isWebsitePage(target, has);

export default {
  id: "folder-readme-broken-link",
  title: "Link to a file that does not exist in the README of a folder",
  severity: "note",
  files: ["**/{README,Readme,readme}.md"],
  run(context) {
    // Another check looks at the main ones.
    const main = new Set(context.only(READMES).files.map(({ path }) => path));
    const readmes = context.files.filter(
      ({ path }) => !main.has(path) && !isTest(path) && !isFromElsewhere(path) && !DOCS.test(path),
    );
    return readmes.flatMap((file) => brokenLinks(file, context, (link) => isPath(link, context)));
  },
};
