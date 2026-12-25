# package-several-lockfiles

Severity: warning.

## What it finds

Lockfiles of different package managers in the same folder, such as `package-lock.json` and `yarn.lock`.

`yarn.lock` next to a lockfile of Bun is left out, because Bun can [write both](https://bun.sh/docs/install/lockfile). Folders for tests are left out too.

## Why it matters

Each package manager reads and updates only its own file. The others get old, and whoever uses them installs different versions, with errors that are hard to reproduce. Tools that choose the package manager from the lockfile, such as hosting services, can choose the wrong one.

## How to fix it

Remove the ones that you do not use:

```bash
git rm yarn.lock
```

To say which one the project uses, add [`packageManager`](https://github.com/nodejs/corepack#when-authoring-packages) to `package.json`.

## When to turn it off

If you keep several on purpose and something updates all of them.
