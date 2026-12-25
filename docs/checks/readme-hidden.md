# readme-hidden

Severity: note.

## What it finds

A README in `.github` when there is another one in the main folder.

A README in `docs` is fine, because it comes last.

## Why it matters

GitHub shows only one README on the page of the repository, and [`.github` goes first](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes). It is often a file about the workflows, and nobody sees the real one.

## How to fix it

Give the one in `.github` another name, such as `.github/NOTES.md`, or keep only one.

## When to turn it off

If it is on purpose: for example, one README for GitHub and another for npm.
