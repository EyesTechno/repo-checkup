# workflow-run-unknown-workflow

Severity: error.

## What it finds

A `workflow_run` event where no workflow of the repository has any of the names in `workflows`.

If one of the names exists, the others are not reported, because they can be the ones that a workflow has in other branches. Names with [special characters](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#onworkflow_runworkflows), such as `*`, are patterns and are left out too.

## Why it matters

The workflow never starts and there is no error. It usually happens after renaming the other one.

## How to fix it

Use the `name` that is written at the top of the other workflow, with the same capital letters:

```yaml
on:
  workflow_run:
    workflows: [Test]
    types: [completed]
```

## When to turn it off

If it waits for a workflow that is only in another branch.
