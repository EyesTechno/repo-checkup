import { brokenLinks } from "../src/link-helpers.js";

const NAMES = /^(?:\.github\/)?(?:contributing|security|support|code_of_conduct|governance)\.md$/i;

export default {
  id: "docs-broken-link",
  title: "Link to a file that does not exist in the community files",
  severity: "warning",
  files: ["{,.github/}*.{md,MD}"],
  run: (context) =>
    context.files.filter(({ path }) => NAMES.test(path)).flatMap((file) => brokenLinks(file, context)),
};
