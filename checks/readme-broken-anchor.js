import { brokenAnchors } from "../src/anchor-helpers.js";
import { READMES } from "../src/link-helpers.js";

export default {
  id: "readme-broken-anchor",
  title: "README link to a section that does not exist",
  severity: "warning",
  files: READMES,
  run: (context) => brokenAnchors(context.files, context),
};
