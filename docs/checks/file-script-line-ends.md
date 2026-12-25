# file-script-line-ends

Severity: error.

## What it finds

Scripts that git stores with Windows line ends (CRLF):

- files that end in `.sh`, `.bash`, `.zsh` or `.ksh`,
- any other file that is marked as a program and starts with `#!`.

It looks at what git stored, not at the copy on the disk, so it gives the same result on every system. Folders for tests are left out.

## Why it matters

Linux and macOS take the extra character as part of each command and of the program in the first line. The script fails with errors such as `bad interpreter` or `$'\r': command not found`, also inside Docker images.

## How to fix it

Say in `.gitattributes` that these files always use Linux line ends, and store them again:

```gitattributes
*.sh text eol=lf
```

```bash
git add --renormalize .
```

The [git documentation](https://git-scm.com/docs/gitattributes#_end_of_line_conversion) explains the options.

## When to turn it off

If the scripts only run on Windows, for example with Git Bash.
