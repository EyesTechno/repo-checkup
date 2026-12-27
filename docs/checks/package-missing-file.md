# package-missing-file

Severity: error.

## What it finds

Files that `package.json` names and that are not in the repository:

- the commands in `bin`,
- the files that `scripts` run with `node`, such as `node scripts/build.js`.

Files that a build creates are left out: the ones that `.gitignore` excludes, the ones in folders such as `dist` or `build`, and the ones with a TypeScript file of the same name. So are scripts that change folder, packages made for tests, and the ones in `node_modules` or `bower_components`. If files in `exports` are missing too, the package is put together in another folder, and its commands are not checked. `main` is not checked, because `npm init` adds one even when there is no such file.

Scripts whose name starts with `_` are left out too if no other script runs them, because they are turned off.

## Why it matters

The script fails with "Cannot find module" for everybody, or the command does not exist after installing the package. It often works for the person who wrote it, because the file is on their disk but was never added to git.

## How to fix it

Correct the path, or add the file with `git add`. If a build creates it, add its folder to `.gitignore`.

## When to turn it off

If something outside the repository creates the file. JSON has no comments to ignore one line, so list the file under `ignore` in the config.
