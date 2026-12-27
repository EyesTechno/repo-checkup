# folder-readme-broken-link

Severity: note.

## What it finds

Links and images that lead to a file or folder not tracked by git, in a README that is inside a folder, such as `packages/app/README.md`. GitHub shows it below the files of that folder.

These are left out, because their links often start in another place: folders for tests, `docs`, `content`, templates, and code of others in folders such as `vendor` or `third_party`. So are links to folders that a build creates, such as `dist`.

For the main README there is [readme-broken-link](readme-broken-link.md).

If several links of a file lead to the same file or folder that is not there, it is one finding. So are all the links of a folder that are written for the one above it, for example because somebody moved the pages one folder down. The same goes for the pictures that are missing in one folder, and for the same link in several READMEs.

## Why it matters

Readers get an error page or a missing picture. When code moves to another folder, these are the links that nobody updates.

## How to fix it

Correct the path, or add the file. The path starts in the folder of the README: from `packages/app/README.md`, the license is `../../LICENSE`.

## When to turn it off

If these files are only read somewhere else, such as a website with other paths.
