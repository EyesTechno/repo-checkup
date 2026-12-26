# workflow-missing-permission

Severity: error.

## What it finds

Steps that use an action without the permissions that its docs ask for, when the job or the workflow has `permissions`:

| Action | Needs to write |
| --- | --- |
| [`actions/deploy-pages`](https://github.com/actions/deploy-pages#security-considerations) | `pages`, `id-token` |
| [`actions/attest`](https://github.com/actions/attest#usage), `attest-build-provenance`, `attest-sbom` | `id-token`, `attestations` |
| [`actions/labeler`](https://github.com/actions/labeler#recommended-permissions) | `pull-requests` |
| [`github/codeql-action`](https://github.com/github/codeql-action#workflow-permissions) `analyze`, `upload-sarif` | `security-events` |
| [`softprops/action-gh-release`](https://github.com/softprops/action-gh-release#permissions) | `contents` |
| [`peaceiris/actions-gh-pages`](https://github.com/peaceiris/actions-gh-pages) | `contents` |
| [`JamesIves/github-pages-deploy-action`](https://github.com/JamesIves/github-pages-deploy-action) | `contents` |
| [`peter-evans/create-pull-request`](https://github.com/peter-evans/create-pull-request#token) | `contents`, `pull-requests` |
| [`pypa/gh-action-pypi-publish`](https://github.com/pypa/gh-action-pypi-publish#trusted-publishing) without a password | `id-token` |

Steps with another token are left out. `action-gh-release` [ignores the variable `GITHUB_TOKEN`](https://github.com/softprops/action-gh-release#environment-variables) from v2.5.3 on, so there only its input `token` counts.

## Why it matters

When `permissions` is written, everything that is not in it is off. The step fails, often in a release, which is not tested before.

## How to fix it

```yaml
jobs:
  deploy:
    permissions:
      pages: write
      id-token: write
```

The permissions of a job replace the ones at the top. Repeat the ones it still needs, such as `contents: read`.

## When to turn it off

If the action gets a token in a way that this check does not know.
