# workflow-removed-action-version

Severity: error.

## What it finds

Steps that use a version of one of GitHub's own actions that no longer works:

| Action | Versions that fail | Announcement |
| --- | --- | --- |
| `actions/upload-artifact`, `actions/download-artifact` | Before v4 | [April 2024](https://github.blog/changelog/2024-04-16-deprecation-notice-v3-of-the-artifact-actions/) |
| `actions/upload-pages-artifact` | Before v3 | [December 2024](https://github.blog/changelog/2024-12-05-deprecation-notice-github-pages-actions-to-require-artifacts-actions-v4-on-github-com/) |
| `actions/deploy-pages` | Before v4 | The same |
| `actions/cache` | v1, v2, v3.0 to v3.3 and v4.0 to v4.1 | [List of versions](https://github.com/actions/cache/discussions/1510) |

`actions/cache@v3` and `actions/cache@v4` work, because they point to the newest version of each one. Versions given as a commit are not checked.

## Why it matters

The version is still there, so the workflow looks right, but the service behind it is gone and the step fails.

## How to fix it

Use a newer version. From v4 on, `upload-artifact` does not add files to an artifact that exists already, so a matrix needs a different name for each job. The [migration guide](https://github.com/actions/upload-artifact/blob/main/docs/MIGRATION.md) has examples.

## When to turn it off

If the workflow runs on GitHub Enterprise Server, where the old versions still work.
