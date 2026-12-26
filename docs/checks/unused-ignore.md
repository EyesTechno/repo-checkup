# unused-ignore

Severity: note.

## What it finds

Comments with `repo-checkup-ignore:` that:

- name a check that does not exist, or
- name a check that finds nothing on that line any more.

It only judges the checks that ran, so with `--only`, or for a check that is turned off, their comments are left out. So are files for tests, and the examples in the code blocks of guides.

## Why it matters

A comment with a wrong name hides nothing. One that is no longer needed hides the problem if it comes back later.

## How to fix it

Correct the name, with `repo-checkup --list` to see them all, or remove the comment.

## When to turn it off

If you use several versions of repo-checkup and they do not have the same checks.
