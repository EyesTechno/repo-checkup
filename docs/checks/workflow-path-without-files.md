# workflow-path-without-files

Severity: note. It is a warning for a folder written as a file, and an error if no path of the filter matches, because then the event never starts the workflow.

## What it finds

Entries of `paths` and `paths-ignore` that match no file of the repository:

- The file or the folder is not there, as with `doc/**` in a repository that has `docs`. Capital letters count. Entries of `paths-ignore`, and those that start with `!`, are left out here, because they do no harm.
- The entry is a folder, such as `src/lib`. GitHub [compares each entry with the whole path of a file](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#patterns-to-match-file-paths), so it needs `src/lib/**`.

An entry that is in several events or workflows is one finding.

Entries that start with a wildcard, such as `**/yarn.lock`, and names with one in a folder that exists, such as `docs/*.txt`, are left out, because they can be there for files that come later. For entries that start with `/` or `./` there is [workflow-path-never-matches](workflow-path-never-matches.md).

## Why it matters

Usually the files moved and the filter stayed. With `paths`, a change in the new place does not run the tests. With `paths-ignore`, a change in the docs runs them all. GitHub does not warn.

## How to fix it

Write the path that the files have now, or remove the entry:

```yaml
on:
  push:
    paths:
      - src/lib/**
      - package.json
```

## When to turn it off

If the workflow is copied from another repository as it is, and the entries are for files that only some of them have.
