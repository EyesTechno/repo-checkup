const README = /^(\.github\/|docs\/|)readme(?:\.(?:md|markdown|mdown|rst|txt|adoc|asciidoc|org))?$/i;

export default {
  id: "readme-hidden",
  title: "README that GitHub hides behind another one",
  severity: "note",
  files: ["*"],
  run({ paths }) {
    const found = (folder) => paths.find((path) => README.exec(path)?.[1].toLowerCase() === folder);
    const [shown, main] = [found(".github/"), found("")];
    if (!shown || !main) return [];
    return [
      {
        file: shown,
        line: 1,
        message: `GitHub shows this file on the page of the repository, and not ${main}.`,
        fix: "Keep only one of them, or give this one another name if it is about the .github folder.",
      },
    ];
  },
};
