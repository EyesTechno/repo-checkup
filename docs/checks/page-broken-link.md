# page-broken-link

Severity: note.

## What it finds

Links and images that lead to a file not tracked by git, in the Markdown files of the `docs` folder and of any other place, such as `docs/setup.md` or `DEVELOPERS.md`. Only links to a name with an ending, such as `keys.md`, `img/start.png` or `../src/main.go`, because the others can be pages of a website.

If several links of a file lead to the same file or folder that is not there, it is one finding. So are all the links of a folder that are written for the one above it, for example because somebody moved the pages one folder down.

These files are left out:

- READMEs and community files, which have their own checks: [readme-broken-link](readme-broken-link.md), [folder-readme-broken-link](folder-readme-broken-link.md) and [docs-broken-link](docs-broken-link.md).
- Pages that Docusaurus, dumi, DocFX, mdBook, MkDocs, Paradox, Sphinx, VitePress or VuePress turn into a website. Those programs already say which links are broken.
- Pages with settings between `---` at the top, and folders such as `content` or `website`. They are for a website, with other paths.
- Texts about the past, such as `CHANGELOG.md` or a folder called `archive`.
- Texts about one moment, which nobody corrects later: folders such as `plans`, `audits`, `design` or `rfcs`, and names with a date, such as `2026-05-30-login.md`.
- Tests, templates, forms for issues and pull requests, and code of others.
- Pages with three links or more where none works, neither from their folder nor from one above. A program copies them to another folder or includes them in another page.

So are links to files that a `.gitignore` excludes, to folders that a build creates, and those that start with `/`.

## Why it matters

Readers get an error page or a missing picture. Often a page moved to another folder, or the link is written from the top of the repository: in `docs/setup.md`, `docs/keys.md` leads to `docs/docs/keys.md`.

## How to fix it

Correct the path, or add the file. GitHub [reads the path from the folder of the page](https://docs.github.com/en/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax#relative-links): from `docs/setup.md`, another page of `docs` is `keys.md`.

## When to turn it off

If the pages are only read on a website that uses other paths.
