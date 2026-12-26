# workflow-unknown-npm-script

Severity: error.

## What it finds

`npm run x` and `npm test` in a workflow, when the `package.json` of that folder has no script with that name.

It follows `working-directory` and `cd`. Commands with `--workspace`, `--prefix` or `--if-present` are left out, and so are jobs with files of another repository.

## Why it matters

npm stops with `Missing script` and the job fails. It usually happens after a script is renamed, in a workflow that does not run in every pull request, such as a release.

## How to fix it

Use the new name of the script, or add it to `scripts`. If it is optional, use [`--if-present`](https://docs.npmjs.com/cli/commands/npm-run):

```yaml
- run: npm run build --if-present
```

## When to turn it off

If a step before changes `package.json` in a way that this check does not see.
