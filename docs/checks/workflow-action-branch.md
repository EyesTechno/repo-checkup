# workflow-action-branch

Severity: warning.

## What it finds

Actions and reusable workflows of another owner that are used from a branch, such as `@main` or `@master`. There is one finding for each action, at the first place where it is used.

It says nothing when:

- the files do not say who owns this repository, for example in `package.json` or `go.mod`
- there is a [lockfile for actions](https://github.blog/changelog/2026-10-28-github-actions-workflow-lockfiles-are-generally-available/)
- it is `dtolnay/rust-toolchain`, where every version is a branch

Tags are not reported, although they can move too.

## Why it matters

Any change in the branch runs in the next job, with its token and its secrets, before anybody has tried it. It can also break the workflow on a day when nothing changed here.

## How to fix it

```yaml
- uses: owner/action@v2
# Safer: a commit cannot change.
- uses: owner/action@3d3c42e5aac5ba805825da76410c181273ba90b1 # v2.1.0
```

GitHub [recommends the commit](https://docs.github.com/en/actions/reference/security/secure-use#using-third-party-actions), and Dependabot can keep it up to date.

## When to turn it off

If you trust those owners as much as yourself.
