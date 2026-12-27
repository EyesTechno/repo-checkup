# committed-secret

Severity: error.

## What it finds

- GitHub and npm tokens with a correct checksum, except the ones of installed GitHub Apps (`ghs_`), which [expire after an hour](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-an-installation-access-token-for-a-github-app).
- GitHub fine-grained, GitLab and Slack tokens, live Stripe keys and AWS secret keys. They have no checksum, so one that somebody invented for a test, with random letters, is also reported.
- Private keys, except in tests, examples and docs, or next to a certificate for `localhost` or another [name that is only for tests](https://www.rfc-editor.org/rfc/rfc2606). A folder called `dev` can have the real key of a server, so the ones there are reported.

It never shows the value, only the file and the line. If a token is part of a name or a path, every check writes it as `ghp_***`. It looks at the tracked files as they are now, not at the history, and only at formats that are hard to confuse with something else.

## Why it matters

Anyone who can read the repository can use the secret. Bots find them in public repositories within minutes.

## How to fix it

1. Revoke the secret. Deleting the line is not enough, because it stays in the history and in the copies others have.
2. Remove it from the file.
3. Load the new one from the environment or from a secret manager.

## When to turn it off

If you already use a scanner that also reads the history, such as [Gitleaks](https://github.com/gitleaks/gitleaks). For a key that protects nothing, ignore just that file.
