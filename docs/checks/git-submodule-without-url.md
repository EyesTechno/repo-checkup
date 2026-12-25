# git-submodule-without-url

Severity: error.

## What it finds

Submodules that are not in `.gitmodules`, or that are there without `url`.

## Why it matters

A submodule is only the id of a commit. Git reads in [`.gitmodules`](https://git-scm.com/docs/gitmodules) where to download it from. Without that, the folder is empty in every clone and `git submodule update` stops with "No url found for submodule path".

It usually happens by accident: `git add` was used on a folder that has its own `.git` inside, for example a project that was cloned there.

## How to fix it

If the files should be part of this repository:

```bash
git rm --cached folder
rm -rf folder/.git
git add folder
```

Deleting `folder/.git` also deletes the history of the other project, so check first that it is stored somewhere else.

If it should be a submodule, remove it from git in the same way and add it with its address:

```bash
git submodule add https://github.com/owner/project folder
```

## When to turn it off

There is no good reason to keep one. If another tool fills the folder, ignore just that path.
