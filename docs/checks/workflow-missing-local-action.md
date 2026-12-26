# workflow-missing-local-action

Severity: error.

## What it finds

- Steps that use an action of the same repository, with `./` or `$/`, when there is no `action.yml` or `Dockerfile` there.
- Jobs that use a reusable workflow of the same repository that does not exist.
- `$/` with an `@` and a version, which is not allowed.

`./` looks in the files of the job. If they are from another repository, another branch or another folder, or a step before clones or copies something, the step is left out.

## Why it matters

If the workflow does not exist, GitHub rejects the whole file. If the action does not exist, the job fails when it gets to that step.

## How to fix it

Both start at the top of the repository, not at the folder of the workflow:

```yaml
- uses: $/.github/actions/build
```

GitHub [recommends `$/`](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#example-using-an-action-in-the-same-repository-as-the-workflow-at-the-running-commit-recommended), which works without `actions/checkout`.

## When to turn it off

If a step before creates the action in a way that this check does not see, such as a script.
