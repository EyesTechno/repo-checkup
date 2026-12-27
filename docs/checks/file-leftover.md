# file-leftover

Severity: warning.

## What it finds

Tracked files that a system or a tool leaves behind:

- `.DS_Store`, `Thumbs.db` and `desktop.ini`,
- `.name.swp` and `.name.swo`, from Vim,
- `*.orig` and `*.rej`, from merges and patches, except `Cargo.toml.orig`, which [Cargo adds](https://doc.rust-lang.org/cargo/commands/cargo-package.html) to every package,
- `*.pyc` and `*.pyo`, from Python.

There is one finding for each kind, with the other places in its message. In folders for tests and for code of others, such as `vendor`, only the first two names are reported.

## Why it matters

They change on every computer, so they cause conflicts and noise in the history. Some say more than expected: `.DS_Store` holds the names of files in the folder, even ones that are not in git, and a Vim file holds the text being edited.

## How to fix it

Remove them from git and add them to `.gitignore`:

```bash
git rm --cached .DS_Store
echo .DS_Store >> .gitignore
```

Each person can also ignore the files of their own system in every repository, with [`core.excludesFile`](https://git-scm.com/docs/gitignore#_description).

## When to turn it off

If one of these files is part of the project, for example a `desktop.ini` that gives a folder its icon. Ignore just that file.
