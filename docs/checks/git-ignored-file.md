# git-ignored-file

Severity: note.

## What it finds

Files that are in git although a rule of a `.gitignore` excludes that file by its name, such as `/config/local.yml` or `uv.lock`. There is one finding for each rule, on its line of the `.gitignore`.

Files that a wide rule excludes, such as `*.png`, `lib/` or `.*`, are left out, because people often add some of them on purpose. So are `.gitkeep` and similar files, folders for tests, `node_modules`, and the settings of editors in `.vscode` and `.idea`.

## Why it matters

`.gitignore` [has no effect on files that git already tracks](https://git-scm.com/docs/gitignore#_description), so their changes keep going into commits. Often the file was added before the rule. If it was added on purpose, some tools that read `.gitignore`, such as search and format tools, skip it.

## How to fix it

If the file should not be in git, remove it from there and keep it on the disk:

```bash
git rm --cached path/to/file
```

If it should, remove the rule. If the rule is for files with that name in other folders, add an exception below it, such as `!/docs/uv.lock`. `git ls-files -ci --exclude-standard` lists all the tracked files that a rule excludes.

## When to turn it off

If you add ignored files on purpose with `git add --force`. For one rule, write the comment `# repo-checkup-ignore: git-ignored-file` above it.
