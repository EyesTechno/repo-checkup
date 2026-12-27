// Helpers to know which Markdown files a program turns into a website. There the sections have
// other names than on GitHub, and that program already says which links are broken.
import { folderOf, nameOf } from "./path-helpers.js";

// Other programs have a conf.py too.
const isSphinx = ({ text }) => /^(?:extensions|html_theme|master_doc)\s*=/m.test(text);

// The pages are in "docs" unless the settings name another folder, as in "docs_dir: guide".
function pagesOfMkDocs({ path, text }) {
  const name = /^docs_dir:\s*["']?(?:\.\/)?([^"'\s#]+?)\/?["']?\s*(?:#.*)?$/m.exec(text)?.[1] ?? "docs";
  return [folderOf(path), name].filter(Boolean).join("/");
}

// The settings are in a folder of their own, as in docs/.vitepress/config.js.
function pagesOfVitePress({ path }) {
  const match = /^(?:(.+)\/)?\.(?:vitepress|vuepress)$/.exec(folderOf(path));
  return match ? (match[1] ?? "") : null;
}

// The files with the settings of each program, and the folder of its pages, or null if it is of another one.
const PROGRAMS = [
  { settings: /^conf\.py$/, pages: (file) => (isSphinx(file) ? folderOf(file.path) : null) },
  { settings: /^mkdocs\.ya?ml$/, pages: pagesOfMkDocs },
  { settings: /^config\.\w+$/, pages: pagesOfVitePress },
  // Docusaurus, dumi, mdBook and DocFX
  {
    settings: /^(?:docusaurus\.config\.\w+|\.dumirc\.\w+|book\.toml|docfx\.json)$/,
    pages: ({ path }) => folderOf(path),
  },
];

// Paradox has no settings of its own, but always this folder.
const PARADOX = /(^|\/)src\/main\/paradox\//;

function websiteFolder(path, open) {
  const program = PROGRAMS.find(({ settings }) => settings.test(nameOf(path)));
  const file = program && open(path);
  return file ? program.pages(file) : null;
}

// A function that says if a path is a page of a website. The files at the top of the repository
// never are, because people read them on GitHub.
export function websitePages({ paths, file }) {
  const folders = paths.map((path) => websiteFolder(path, file)).filter((folder) => folder !== null);
  return (path) =>
    PARADOX.test(path) ||
    folders.some((folder) => (folder ? path.startsWith(`${folder}/`) : path.includes("/")));
}
