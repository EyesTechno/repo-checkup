# git-ignored-file

Severity: note.

## What it finds

Files that are in git although a `.gitignore` of the repository excludes them. There is one finding for each rule, on its line of the `.gitignore`.

These are left out: `.gitkeep` and similar files, models such as `.env.example`, folders for tests, `node_modules`, and the settings of editors in `.vscode` and `.idea`, which are often added by hand on purpose. So are rules that exclude everything, such as `/*`, because then every file is chosen by hand.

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

An exception does not work if the rule excludes the whole folder, as `logs/` does. Write `logs/*` instead, and the exception below. `git ls-files -ci --exclude-standard` lists all the files.

## When to turn it off

If you add ignored files on purpose with `git add --force`. For one rule, write the comment `# repo-checkup-ignore: git-ignored-file` above it.
