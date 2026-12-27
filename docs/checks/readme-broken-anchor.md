# readme-broken-anchor

Severity: warning.

## What it finds

Links in the README to a `#section` that no heading, `id` or `name` creates, in the README or in another Markdown file of the repository.

The names follow [the rules of GitHub](https://docs.github.com/en/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax#section-links): lower case, no punctuation, a hyphen for each space and a number if the title is repeated. An emoji leaves its space behind, so `## 🚀 Start` is `#-start`. When GitHub could read a title in two ways, both are accepted.

The table and the badge that [all-contributors](https://allcontributors.org) writes are left out, because their links such as `#infra-name` lead nowhere and a change by hand is lost the next time.

It does not know names that only exist in a website made from the files, such as `## Title {#name}`.

## Why it matters

The link does nothing, or opens the file at the top. It usually happens when somebody changes a title and forgets the table of contents.

## How to fix it

Open the page on GitHub, move the mouse over the heading and copy the link that appears.

## When to turn it off

If the README is shown somewhere that names the sections in another way.
