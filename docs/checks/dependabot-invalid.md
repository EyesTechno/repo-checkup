# dependabot-invalid

Severity: error.

## What it finds

Problems in `.github/dependabot.yml`:

- YAML that is not valid, or no `version: 2`
- an entry without `package-ecosystem`, `directory` or `directories`, or `schedule`
- a folder that does not exist
- a folder without the file that npm, Go, Cargo or Composer need, such as `package.json`

Other package managers accept several files, so only the folder is checked. The folders of an entry with `target-branch` are left out, because Dependabot looks for them in that branch. So are the ones with `open-pull-requests-limit: 0`, which [turns off](https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference#open-pull-requests-limit) version updates.

## Why it matters

Dependabot stops and nobody gets a message in the pull requests, so it looks like everything is up to date. The file that GitHub offers as a start has an empty `package-ecosystem`, which is easy to leave like that.

## How to fix it

```yaml
version: 2
updates:
  - package-ecosystem: npm
    directory: /
    schedule:
      interval: weekly
```

The [reference](https://docs.github.com/en/code-security/dependabot/working-with-dependabot/dependabot-options-reference) has all the options. For the workflows, `github-actions` with `directory: /` is right.

## When to turn it off

Never. Without a valid file there are no updates.
