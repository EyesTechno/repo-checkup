# action-missing-shell

Severity: error.

## What it finds

Steps with `run` and no `shell` in a composite action.

## Why it matters

In a workflow the shell is optional. In an action it is [required](https://docs.github.com/en/actions/reference/workflows-and-actions/metadata-syntax#runsstepsshell), and without it GitHub rejects the whole action. It is easy to forget when a step is moved from one to the other.

## How to fix it

```yaml
runs:
  using: composite
  steps:
    - run: npm test
      shell: bash
```

## When to turn it off

Never.
