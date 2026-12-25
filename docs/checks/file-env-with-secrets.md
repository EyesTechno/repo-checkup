# file-env-with-secrets

Severity: error.

## What it finds

Tracked `.env` files, such as `.env` or `.env.production`, where a variable with a name such as `API_KEY`, `DB_PASSWORD` or `SESSION_SECRET` has a value that looks real: 16 characters or more, with letters and numbers.

These are left out:

- files for examples, tests and development, such as `.env.example` and `.env.test`,
- values that look like an example, such as `change-me`, and values that use another variable,
- names such as `VITE_…` and `NEXT_PUBLIC_…`, which end up in the page for everybody,
- the `.env` of [Symfony](https://symfony.com/doc/current/configuration.html#overriding-environment-values-via-env-local), which is made to be in git.

It shows the names of the variables, never the values.

## Why it matters

Anyone who can read the repository can use the secrets, also after the file is deleted, because it stays in the history.

## How to fix it

1. Change every secret of the file in the service it belongs to.
2. Remove the file from git, but not from the disk: `git rm --cached .env`
3. Add `.env` to `.gitignore`.
4. Add a `.env.example` with the names and no values, so that others know what they need.

## When to turn it off

If the values are encrypted or only work on your own computer. Ignore just that file.
