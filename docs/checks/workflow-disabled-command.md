# workflow-disabled-command

Severity: error.

## What it finds

Scripts that print `::set-env` or `::add-path`, in workflows and composite actions.

`::set-output` and `::save-state` are not reported. They are old too, but GitHub [decided to keep them for now](https://github.blog/changelog/2023-07-24-github-actions-update-on-save-state-and-set-output-commands/).

## Why it matters

Any program that prints text could use these commands to change the next steps, so GitHub [disabled them in November 2020](https://github.blog/changelog/2020-11-09-github-actions-removing-set-env-and-add-path-commands-on-november-16/). A step that prints one fails.

## How to fix it

```yaml
- run: |
    echo "NAME=value" >> "$GITHUB_ENV"
    echo "/some/folder" >> "$GITHUB_PATH"
```

## When to turn it off

Workflows with `ACTIONS_ALLOW_UNSECURE_COMMANDS` are left out already, so there should be no need.
