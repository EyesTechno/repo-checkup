# workflow-unknown-input

Severity: error. It is a note when `||` gives another value, as in `inputs.x || 'latest'`, and in the `name` of a workflow, a job or a step, which is only shown.

## What it finds

- `inputs.x` or `github.event.inputs.x` in a workflow, when neither `workflow_dispatch` nor `workflow_call` has an input `x`.
- `inputs.x` in an action whose `inputs` do not have `x`.

Files that end in `.lock.yml` are left out, because a program makes them.

## Why it matters

GitHub does not warn. The value is an empty text, so a step uses the default branch instead of the one it was given, or installs another version. It usually happens after copying part of a workflow, or renaming an input.

## How to fix it

```yaml
on:
  workflow_dispatch:
    inputs:
      version:
        type: string
```

In a workflow with several events, [`inputs`](https://docs.github.com/en/actions/reference/workflows-and-actions/contexts#inputs-context) is empty in the ones that have none. Use `${{ inputs.version || 'latest' }}` for them.

## When to turn it off

Never. If an input is gone on purpose, remove what reads it.
