# workflow-permissions

Severity: warning.

## What it finds

- Jobs with no `permissions`, neither their own nor at the top of the workflow.
- `permissions: write-all`.

Workflows that only run with `workflow_call` are left out, because they get the permissions of the one that calls them.

## Why it matters

Each job gets a token for the repository. Without `permissions`, what it can do depends on a setting that is not in the code, and in older repositories and organizations it can write. If an action or a dependency is compromised, so is everything the token can change.

## How to fix it

```yaml
permissions:
  contents: read

jobs:
  release:
    permissions:
      contents: write
```

Give each job only what it needs.

## When to turn it off

If the default of the repository is already read only and you prefer to rely on it.
