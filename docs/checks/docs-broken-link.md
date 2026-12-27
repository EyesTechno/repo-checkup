# docs-broken-link

Severity: warning.

## What it finds

Links and images that lead to a file or folder not tracked by git, in the files that GitHub offers to people who want to take part: `CONTRIBUTING.md`, `SECURITY.md`, `SUPPORT.md`, `CODE_OF_CONDUCT.md` and `GOVERNANCE.md`, in the main folder or `.github`.

For the README there is [readme-broken-link](readme-broken-link.md), and for the `docs` folder and other pages, [page-broken-link](page-broken-link.md).

If several links of a file lead to the same file or folder that is not there, it is one finding. So are all the links of a folder that are written for the one above it, for example because somebody moved the pages one folder down.

## Why it matters

People who want to help, or to report a security problem, get an error page.

## How to fix it

Correct the path, or add the file. The path starts in the folder of the file that has the link: from `.github/CONTRIBUTING.md`, the license is `../LICENSE`.

## When to turn it off

If these files are only read somewhere else, such as a website with other paths.
