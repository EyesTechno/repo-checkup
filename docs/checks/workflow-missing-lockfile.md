# workflow-missing-lockfile

Severity: error.

## What it finds

- `npm ci` in a folder with a `package.json` and no `package-lock.json` or `npm-shrinkwrap.json`, there or in a folder above.
- `cache: npm`, `yarn` or `pnpm` in `actions/setup-node`, with no lockfile at the top of the repository and no `cache-dependency-path`.

It follows `working-directory` and `cd`. When it cannot know the folder, or a step before can create the file, it says nothing.

## Why it matters

[`npm ci`](https://docs.npmjs.com/cli/commands/npm-ci) only installs what the lockfile says and stops without one, and [setup-node](https://github.com/actions/setup-node#caching-global-packages-data) stops too. On your computer the file exists, so it is easy to miss that it is not in git, often because of `.gitignore`.

## How to fix it

Add the lockfile to git. If it is in another folder:

```yaml
- uses: actions/setup-node@v6
  with:
    cache: npm
    cache-dependency-path: web/package-lock.json
```

If the project does not want one, use `npm install` and no `cache`.

## When to turn it off

If something that this check does not see creates the file.
