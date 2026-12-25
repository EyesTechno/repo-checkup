import { brokenLinks, READMES } from "../src/link-helpers.js";

export default {
  id: "readme-broken-link",
  title: "README link to a file that does not exist",
  severity: "warning",
  files: READMES,
  run: (context) => context.files.flatMap((file) => brokenLinks(file, context)),
};
