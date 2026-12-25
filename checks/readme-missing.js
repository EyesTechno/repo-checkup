const README = /^(?:\.github\/|docs\/)?readme(?:\.[^/]+)?$/i;

export default {
  id: "readme-missing",
  title: "No README",
  severity: "warning",
  files: ["*"],
  run({ paths }) {
    if (!paths.length || paths.some((path) => README.test(path))) return [];
    return [
      {
        file: "README.md",
        message:
          "There is no README, so the page of the repository does not say what it is or how to use it.",
        fix: "Add a README.md in the main folder with what the project does and how to start.",
      },
    ];
  },
};
