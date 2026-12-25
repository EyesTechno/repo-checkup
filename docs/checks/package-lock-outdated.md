# package-lock-outdated

Severity: error.

## What it finds

A `package-lock.json` or `npm-shrinkwrap.json` where a dependency of `package.json`, or of one of its workspaces:

- is missing, or
- has a version that is outside the range that `package.json` asks for.

It compares the version, not the text of the range: if `package.json` goes from `^2.1.0` to `^2.1.1` and the lockfile has 2.1.3, npm accepts it, and so does this check. Ranges that are not clear, such as tags, are left out. So are lockfiles from npm 6 and earlier, peer dependencies, and versions when there are `overrides`.

## Why it matters

[`npm ci`](https://docs.npmjs.com/cli/commands/npm-ci) stops with an error when both files do not match, so the workflows and the Docker images that use it fail. It happens when someone edits `package.json` by hand, or commits it without the lockfile.

## How to fix it

```bash
npm install
git add package.json package-lock.json
```

## When to turn it off

If the project does not use `npm ci`. It is better to remove a lockfile that nobody uses.
