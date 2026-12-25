# git-case-collision

Severity: error.

## What it finds

Tracked paths that only differ in capital letters, or in how an accent is stored: `Logo.png` and `logo.png`. Also a file and a folder with the same name, such as `Build` and `build/`.

Two folders such as `Docs/` and `docs/` are fine on their own, because their files end up together.

## Why it matters

On most Macs and on Windows both paths are the same place on the disk. After cloning, only one of the files is there, git shows changes that nobody made, and a commit can replace one file with the other. Git has the setting [`core.ignoreCase`](https://git-scm.com/docs/git-config#Documentation/git-config.txt-coreignoreCase) for these systems, but it does not solve this.

## How to fix it

Often one of them is an old copy, from a file that was renamed. Remove it from git, but not from the disk:

```bash
git rm --cached Logo.png
```

If both are needed, give one another name with `git mv`.

## When to turn it off

If the project only runs on Linux and nobody clones it on another system.
