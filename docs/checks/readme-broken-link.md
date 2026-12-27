# readme-broken-link

Severity: warning.

## What it finds

Links and images in the README that lead to a file or folder that is not tracked by git, in the main folder, `docs` or `.github`. Capital letters have to match, as they do on GitHub.

It does not look at websites, at `#sections` or at links that leave the repository, such as `../../issues`.

If several links of a file lead to the same file or folder that is not there, it is one finding. So are all the links of a folder that are written for the one above it, for example because somebody moved the pages one folder down.

## Why it matters

Readers get an error page or a missing picture. The usual reasons are a file that was moved, or one that was never added to git.

## How to fix it

Correct the path, or add the file. A link to a website has to start with `https://`. If a `.gitignore` excludes the file, as with `.env`, do not add it: write its name without a link.

## When to turn it off

If the README is shown somewhere else, such as a website where the paths are different. To check links to websites, use [lychee](https://github.com/lycheeverse/lychee).
