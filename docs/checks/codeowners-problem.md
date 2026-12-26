# codeowners-problem

Severity: warning.

## What it finds

In the `CODEOWNERS` file that GitHub uses:

- Owners that are not `@name`, `@organization/team` or an email address.
- Paths with `!` or `[ ]`, which work in `.gitignore` but not here.
- Paths that match no tracked file. Capital letters count. A name with `*` in a folder that exists, such as `src/go.*`, is left out, because it can be there for files that come later.
- Lines above a `*`: the last line that covers a file is the only one that counts.

Also a second `CODEOWNERS`, which is never read. GitHub uses the first it finds in `.github`, the main folder and `docs`.

It cannot tell if the users and teams exist or can write to the repository.

## Why it matters

GitHub [skips what it does not understand](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners#codeowners-syntax). Nobody is asked to review those files, and there is no warning in the pull request.

## How to fix it

Put the general line first and the exceptions below:

```text
*        @octocat
/docs/   @octo-org/writers
```

After the change, open the file on GitHub: it marks the lines with errors.

## When to turn it off

If the file has paths for things that do not exist yet. Ignore just those lines with a comment on the line above.
