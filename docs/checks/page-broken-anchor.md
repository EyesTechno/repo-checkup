# page-broken-anchor

Severity: note.

## What it finds

Links to a `#section` that no heading, `id` or `name` creates, in the Markdown files that are not the main README, such as `docs/setup.md`, `CONTRIBUTING.md` or `packages/app/README.md`. The section can be in the same page or in another one.

The names follow the rules of GitHub, as [readme-broken-anchor](readme-broken-anchor.md) explains. That check looks at the main README.

These are left out:

- Pages that Docusaurus, dumi, DocFX, mdBook, MkDocs, Paradox, Sphinx, VitePress or VuePress turn into a website, because they name the sections in another way. The files with their settings, such as `mkdocs.yml`, say which folder it is.
- Pages with settings between `---` at the top, and folders such as `content` or `website`. They are for a website, which can name the sections in another way.
- Names that a page chooses with `## Title {#name}`.
- Texts about the past, such as `CHANGELOG.md` or a folder called `archive`.
- Texts about one moment, which nobody corrects later: folders such as `plans`, `audits`, `design` or `rfcs`, and names with a date, such as `2026-05-30-login.md`.
- Tests, templates, forms for issues and pull requests, and code of others.

## Why it matters

The link does nothing, or opens the page at the top. It usually happens when somebody changes a title and forgets the table of contents.

## How to fix it

Open the page on GitHub, move the mouse over the heading and copy the link that appears.

## When to turn it off

If the pages are only read on a website that names the sections in another way.
