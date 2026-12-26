# workflow-path-never-matches

Severity: error.

## What it finds

Patterns in `paths` and `paths-ignore` that start with `/`, `./` or `../`, or that have `//` or `/./` inside.

## Why it matters

GitHub compares the [whole path from the top of the repository](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#patterns-to-match-file-paths), which has no slash at the start. The workflow does not run when those files change, and there is no error. In `.gitignore` and `CODEOWNERS` a slash at the start is right, so it is easy to mix them up.

## How to fix it

```yaml
on:
  push:
    paths:
      - docs/**
```

## When to turn it off

Never.
