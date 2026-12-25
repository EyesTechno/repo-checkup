# readme-broken-badge

Severity: warning.

## What it finds

- Badges and links in the README to a workflow of this same repository that does not exist, on GitHub or through Shields.io.
- Badges with the old address of Shields.io, `img.shields.io/github/workflow/status/…`, for any repository.

It takes the name of the repository from `package.json`, `Cargo.toml`, `pyproject.toml` or `go.mod`. If none has it, it only looks at relative links and at the old address.

## Why it matters

Readers see a broken picture or an error where the state of the project should be. It usually happens after changing the name of a workflow.

## How to fix it

Use the [address with the name of the file](https://docs.github.com/en/actions/how-tos/monitor-workflows/add-a-status-badge), which does not change when the title of the workflow does:

```markdown
![Tests](https://github.com/owner/name/actions/workflows/test.yml/badge.svg)
```

Shields.io [removed its old address](https://github.com/badges/shields/issues/8671) because it could not tell the branch well. The new one is `https://img.shields.io/github/actions/workflow/status/owner/name/test.yml?branch=main`.

## When to turn it off

If the README has badges of workflows that are only in another branch.
