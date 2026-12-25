# git-ignored-file

Severity: note.

## What it finds

Files that are in git although a `.gitignore` of the repository excludes them. There is one finding for each folder.

These are left out: `.gitkeep` and similar files, folders for tests, `node_modules`, and the settings of editors in `.vscode` and `.idea`, which are often added by hand on purpose.

## Why it matters

`.gitignore` [has no effect on files that git already tracks](https://git-scm.com/docs/gitignore#_description), so their changes keep going into commits. Often it is a file that was added before the rule, such as a log. In other cases the rule is too wide: then new files next to it are left out without a warning, and some tools that read `.gitignore`, such as search and format tools, skip the file.

## How to fix it

If the file should not be in git, remove it from there and keep it on the disk:

```bash
git rm --cached path/to/file
```

If it should, add an exception below the rule:

```gitignore
*.log
!important.log
```

`git check-ignore -v --no-index path/to/file` shows which rule excludes it.

## When to turn it off

If you add ignored files on purpose with `git add --force`.
