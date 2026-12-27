const GAPS = [
  {
    file: /^(?:\.github\/|docs\/)?code_of_conduct\.md$/i,
    text: /\[(?:INSERT (?:CONTACT METHOD|EMAIL ADDRESS|EMAIL)|NOTE: describe your means of reporting here\.?)\]/i,
    message:
      "The code of conduct does not say where to report a problem: this is still the text of the template.",
    fix: "Write an email address or another way to reach the people in charge.",
  },
  {
    file: /^(?:\.github\/|docs\/)?security\.md$/i,
    text:
      /^Use this section to tell people (?:about which versions of your project are|how to report a vulnerability)/i,
    message:
      "This is still the text of GitHub's template, so it does not say how to report a security problem.",
    fix: "Write which versions get fixes and how to report a problem in private.",
  },
];

export default {
  id: "community-placeholder",
  title: "Code of conduct or security policy that was not filled in",
  severity: "warning",
  files: ["{,.github/,docs/}*.{md,MD}"],
  run: ({ files }) =>
    files.flatMap((file) =>
      GAPS.filter((gap) => gap.file.test(file.path)).flatMap(({ text, message, fix }) => {
        const line = file.lines.findIndex((content) => text.test(content)) + 1;
        return line ? [{ file: file.path, line, message, fix }] : [];
      }),
    ),
};
