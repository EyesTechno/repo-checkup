# workflow-syntax

Severity: error.

## What it finds

Files in `.github/workflows` that are not valid YAML, that are empty, or that have no `on` or no `jobs`.

## Why it matters

GitHub does not run a workflow it cannot read. Tests or releases stop, and it is easy to miss.

## How to fix it

Correct the YAML at the line shown. The usual reasons are indentation, a key written twice or a quote that is not closed.

## When to turn it off

Never, if the file is a workflow. This check only looks at the basic shape: [actionlint](https://github.com/rhysd/actionlint) checks the rest of the syntax.
