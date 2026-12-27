# package-unknown-script

Severity: error.

## What it finds

Scripts in `package.json` that use `npm run name` or `pnpm run name` when there is no script with that name in the same file.

It leaves out the ones that run in another folder or workspace, `--if-present`, and scripts whose name starts with `_` if no other script runs them, because they are turned off. `yarn run` is left out because it also runs the commands of the dependencies.

## Why it matters

npm stops with "Missing script", and so does everything that comes after it. It usually happens when a script gets another name and the ones that use it do not change.

## How to fix it

Correct the name, or add the script that is missing. `npm run` alone shows the ones there are.

## When to turn it off

If something adds the script before it runs.
