# community-placeholder

Severity: warning.

## What it finds

- A `CODE_OF_CONDUCT.md` from the [Contributor Covenant](https://www.contributor-covenant.org) that still has `[INSERT CONTACT METHOD]` or a similar gap.
- A `SECURITY.md` with the instructions of the [template GitHub offers](https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/configure-vulnerability-reporting/add-security-policy), such as "Use this section to tell people how to report a vulnerability".

It looks in the main folder, `.github` and `docs`.

## Why it matters

Somebody with a problem that should be private finds no way to report it, so they give up or make it public.

## How to fix it

Write an email address, a form or another way to reach the people in charge. For security problems, GitHub has [private reports](https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/configure-vulnerability-reporting/configure-for-a-repository).

## When to turn it off

If the repository is a template and whoever uses it has to fill in the gaps.
