# workflow-untrusted-checkout

Severity: error.

## What it finds

Workflows with `pull_request_target`, or a `workflow_run` that follows a workflow for pull requests, where `actions/checkout` takes the code of the pull request, and then:

- a later step runs it, for example with `npm ci` or a script, and the job has secrets or can write
- or that version of `actions/checkout` refuses it, so the job fails for forks

Jobs with a condition on the author, the repository or a label, or with an `environment`, are left out, because somebody decides if they run. So are the ones with a condition such as `steps.gate.outputs.run == 'true'`, if that earlier step or job, or the workflow of the repository that it calls, looks at the author or at the repository that the pull request comes from.

## Why it matters

These events have the secrets and the token of the repository, also for pull requests from forks. Anyone can send one that changes a script or a dependency and take them.

Since June 2026, [`actions/checkout` refuses this code](https://github.blog/changelog/2026-06-18-safer-pull_request_target-defaults-for-github-actions-checkout/) in v7, and since July in v2.8, v3.7, v4.4, v5.1 and v6.1. Older versions still take it. Since December 2026, GitHub also [blocks `pull_request_target`](https://github.blog/changelog/2026-11-02-pull_request_target-blocked-by-default-december-2/) in public repositories, unless a policy allows it.

## How to fix it

Run the code of the pull request in a workflow with `on: pull_request`, which has no secrets for forks. If something needs a secret after that, such as a comment with the result, save the result as an artifact and use it from a second workflow with `workflow_run`, [without running it](https://docs.github.com/en/actions/reference/security/secure-use).

## When to turn it off

Do not. If one job is safe, ignore just that line and say why.
