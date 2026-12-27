# workflow-bot-actor

Severity: warning.

## What it finds

Conditions such as `github.actor == 'dependabot[bot]'` in workflows with `pull_request_target`.

The ones that also need `github.event.pull_request.head.repo.full_name == github.repository` are left out, because only people who can write in the repository have a branch in it.

## Why it matters

`github.actor` is who did the last thing, not who wrote the pull request. Someone can send a pull request from a fork and make Dependabot act on it, and then the condition is true for code that Dependabot did not write. These workflows often approve or merge, and they have the secrets of the repository.

## How to fix it

Check the author, as the [docs of GitHub](https://docs.github.com/en/code-security/dependabot/working-with-dependabot/automating-dependabot-with-github-actions) do:

```yaml
if: github.event.pull_request.user.login == 'dependabot[bot]'
```

If it is enough for what the workflow does, `on: pull_request` is safer too.

## When to turn it off

If the workflow only does something harmless, such as adding a label.
