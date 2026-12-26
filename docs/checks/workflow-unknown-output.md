# workflow-unknown-output

Severity: error.

## What it finds

Expressions that read something that is not there:

- `steps.x`, when no step of the job has that `id`.
- `needs.x`, when the job does not have `x` in its `needs`.
- `needs.x.outputs.y`, when the job `x` has no output `y`.
- `jobs.x` in the outputs of a reusable workflow, when there is no job `x`.

## Why it matters

GitHub does not warn. The value is an empty text, so a condition is always false or a command gets an empty argument. It usually happens after renaming a step, or copying part of a workflow.

[`needs`](https://docs.github.com/en/actions/reference/workflows-and-actions/contexts#needs-context) only has the jobs that are listed, not the ones that those jobs need. The `if` of a job is an exception: there GitHub also fills in the others, so it is not reported.

## How to fix it

```yaml
jobs:
  build:
    outputs:
      version: ${{ steps.version.outputs.value }}
    steps:
      - id: version
        run: echo "value=1.0" >> "$GITHUB_OUTPUT"
  release:
    needs: build
    steps:
      - run: echo "${{ needs.build.outputs.version }}"
```

## When to turn it off

Never. If an expression is no longer needed, remove it.
