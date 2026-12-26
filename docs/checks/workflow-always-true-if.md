# workflow-always-true-if

Severity: error.

## What it finds

An `if` with something before or after `${{ }}`, in jobs and steps. That includes `${{ }}` between quotes, such as `github.ref == 'refs/heads/${{ inputs.branch }}'`.

## Why it matters

GitHub replaces `${{ }}` with its value and what is left is a text, such as `refs/heads/dev == 'refs/heads/main'`. A text that is not empty is true, so the step always runs. That can be a release from the wrong branch. GitHub [shows a note about it](https://github.blog/changelog/2026-01-29-github-actions-smarter-editing-clearer-debugging-and-a-new-case-function/) in the run, but runs it.

## How to fix it

```yaml
if: github.ref == 'refs/heads/main'
```

An `if` does not need `${{ }}`, except when it starts with `!`.

## When to turn it off

Never. If the step has to run always, remove the `if`.
