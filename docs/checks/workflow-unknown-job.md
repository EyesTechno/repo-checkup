# workflow-unknown-job

Severity: error.

## What it finds

- `needs` with a job that is not in the workflow.
- Jobs that wait for each other, so none can start.

## Why it matters

GitHub rejects the whole workflow, also the jobs that are right. It usually happens after a job is renamed or deleted.

## How to fix it

[`needs`](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#jobsjob_idneeds) takes the id of a job, which is its key under `jobs`, not its `name`:

```yaml
jobs:
  build:
    name: Build everything
  release:
    needs: build
```

## When to turn it off

Never.
