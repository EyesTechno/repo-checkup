# git-conflict-markers

Severity: error.

## What it finds

Files with the three markers of a merge conflict, in order: `<<<<<<< name`, `=======` and `>>>>>>> name`, each at the start of a line.

Folders and files for tests are left out, and so are code blocks in Markdown and AsciiDoc, because guides about git show conflicts there. In other files, a conflict is an example too if the line above it opens a block with three backticks and the one below closes it.

## Why it matters

Someone added the file before resolving the conflict. Both versions are in it, together with the markers, so code does not run and settings cannot be read.

## How to fix it

Open the file, keep the right version of each part and delete the lines with the markers. `git diff --check` finds them before a commit, as the [git documentation](https://git-scm.com/docs/git-diff#Documentation/git-diff.txt---check) explains.

## When to turn it off

If the project works with conflicts, for example a merge tool. Ignore just the files that hold them.
