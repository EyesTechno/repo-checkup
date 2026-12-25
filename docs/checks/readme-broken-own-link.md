# readme-broken-own-link

Severity: warning.

## What it finds

Full links in the README to a file or folder of this same repository that is not tracked by git, such as `https://github.com/owner/name/blob/main/old.md` or an image in `raw.githubusercontent.com`.

It takes the name of the repository from `package.json`, `Cargo.toml`, `pyproject.toml` or `go.mod`. If none has it, it says nothing. It only looks at links to `main`, `master` and `HEAD`, because other branches, tags and commits can have other files.

## Why it matters

Readers get an error page or a missing picture. Full links are common in READMEs that are also shown on npm or PyPI, and they are easy to forget when a file moves.

## How to fix it

Correct the path. If the README is only read on GitHub, a [relative link](https://docs.github.com/en/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax#relative-links) is better, because it also works in forks and in other branches.

## When to turn it off

If you work on a branch whose files are very different from those of the main one.
