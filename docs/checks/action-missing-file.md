# action-missing-file

Severity: error.

## What it finds

Actions whose [`main`, `pre`, `post`](https://docs.github.com/en/actions/reference/workflows-and-actions/metadata-syntax#runs-for-javascript-actions) or [`image`](https://docs.github.com/en/actions/reference/workflows-and-actions/metadata-syntax#runsimage) is a file that is not tracked by git.

If the whole folder is missing, such as `dist`, it is not reported, because some projects only add it to their releases.

## Why it matters

GitHub downloads the action from git and does not install or build anything. It works on your computer, where the file exists, and fails for everybody else.

## How to fix it

Correct the path, which starts at the folder of `action.yml`, or add the file. If `.gitignore` excludes it, use `git add --force`.

## When to turn it off

If the file is only added to the releases, and the docs of the action say to use one.
