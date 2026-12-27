# workflow-permissions

Severity: note, or warning for `write-all`.

## What it finds

- Jobs with no `permissions`, neither their own nor at the top of the workflow.
- `permissions: write-all`.

All the workflows without `permissions` are one finding, because the change is the same.

Workflows that only run with `workflow_call` are left out, because they get the permissions of the one that calls them.

## Why it matters

Each job gets a token for the repository. If an action or a dependency is compromised, so is everything the token can change.

Without `permissions`, what the token can do depends on a setting that is not in the code, so this check cannot see it. It is only a note because the token is often read only already:

- New repositories of a personal account [start with a read-only token](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository). New ones in an organization inherit its setting.
- The ones from before [February 2023](https://github.blog/changelog/2023-02-02-github-actions-updating-the-default-github_token-permissions-to-read-only/) kept what they had, which was a token that can write unless somebody changed it.

The setting is in Settings > Actions > General > Workflow permissions. With `permissions` in the file, forks and copies are limited too.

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

To make `--fail-on warning` stop at these too, raise the level in `.repo-checkup.yml`:

```yaml
severity:
  workflow-permissions: warning
```
