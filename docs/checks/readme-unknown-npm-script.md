# readme-unknown-npm-script

Severity: warning.

## What it finds

`npm run x` or `pnpm run x` in a block of code of the README when the main `package.json` has no script `x`.

It says nothing when the command could be for another place:

- The block changes folder, or creates a project.
- The repository has several packages.
- The README shows the script as something to add.
- The package is for others to install, and the section is not about working on the package itself.

It does not look at `yarn run`, which [also runs programs](https://classic.yarnpkg.com/en/docs/cli/run) that are not scripts.

## Why it matters

It is often the first command that somebody new types, and it fails with "Missing script". See [npm run](https://docs.npmjs.com/cli/commands/npm-run) and [pnpm run](https://pnpm.io/cli/run).

## How to fix it

Write the name that `package.json` has now, or add the script.

## When to turn it off

If the README is mostly about commands to use in other projects.
