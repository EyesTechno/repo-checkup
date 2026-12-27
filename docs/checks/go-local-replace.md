# go-local-replace

Severity: error.

## What it finds

`replace` lines in `go.mod` that lead to a folder outside the repository, or to one that is not tracked:

```
replace example.com/tool => ../tool
```

Folders inside the repository are fine. Modules for tests are left out, and so are paths such as `/tool`, which can exist in the container where the project is built. The ones of somebody's computer, such as `/home/ana/tool`, are reported.

## Why it matters

The folder only exists on the computer of whoever added the line, to try a change in both projects at once. For everybody else the build stops, because Go cannot find the `go.mod` of that folder. The [Go documentation](https://go.dev/ref/mod#go-mod-file-replace) explains how `replace` works.

## How to fix it

Remove the line and ask for a published version with `go get`.

To keep working on both projects at once, use a [workspace](https://go.dev/ref/mod#workspaces) and do not add it to git:

```bash
go work init . ../tool
echo "go.work*" >> .gitignore
```

## When to turn it off

If the repositories are always cloned next to each other, or something else creates the folder before the build.
