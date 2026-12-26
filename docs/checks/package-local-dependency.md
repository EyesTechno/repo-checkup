# package-local-dependency

Severity: error.

## What it finds

- Dependencies in `package.json` with a [path](https://docs.npmjs.com/cli/configuring-npm/package-json#local-paths), such as `../a`, `file:../a`, `link:../a` or `portal:../a`, that is outside the repository, or that starts at the top of a disk.
- Lockfiles that download packages from `localhost`.

Paths inside the repository are left out even if they are not tracked, because a build can create them. So are packages for tests.

## Why it matters

It only works on the computer of whoever added it. Everybody else, and every workflow, fails to install the project.

`localhost` gets into a lockfile when someone installs with a local registry, such as Verdaccio. npm only replaces the address of packages that come from [its own registry](https://docs.npmjs.com/cli/using-npm/config#replace-registry-host).

## How to fix it

Use a published version, the address of the repository of the dependency, or a copy inside this repository, for example as a [workspace](https://docs.npmjs.com/cli/using-npm/workspaces).

For the lockfile, go back to the public registry, delete the lockfile and install again:

```bash
npm config set registry https://registry.npmjs.org/
```

## When to turn it off

If the repository is always cloned next to the one it depends on.
