# docs-broken-link

Severity: warning.

## What it finds

Links and images that lead to a file or folder not tracked by git, in the files that GitHub offers to people who want to take part: `CONTRIBUTING.md`, `SECURITY.md`, `SUPPORT.md`, `CODE_OF_CONDUCT.md` and `GOVERNANCE.md`, in the main folder or `.github`.

It does not look at the `docs` folder, because the tools that build a website from it use other paths. For the README there is [readme-broken-link](readme-broken-link.md).

If several links of a file lead to a folder that is not there, it is one finding.

## Why it matters

People who want to help, or to report a security problem, get an error page.

## How to fix it

Correct the path, or add the file. The path starts in the folder of the file that has the link: from `.github/CONTRIBUTING.md`, the license is `../LICENSE`.

## When to turn it off

If these files are only read somewhere else, such as a website with other paths.
