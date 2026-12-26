# workflow-env-file-injection

Severity: error.

## What it finds

Scripts that write text from strangers, taken from a variable, to one of the files that change the next steps:

- `GITHUB_ENV`, with text that can have several lines: the body of an issue, a comment or a review, or the message of a commit
- `GITHUB_PATH`, with any text

The pull requests of a bot are left out, as in [workflow-script-injection](workflow-script-injection.md).

## Why it matters

Each line of `GITHUB_ENV` is a variable. In a comment such as

```
hello
BASH_ENV=/tmp/x
```

the second line sets another one, and variables such as `BASH_ENV` or `LD_PRELOAD` make the next steps run other code. `GITHUB_PATH` is where the next steps look for their programs.

## How to fix it

Give the value to each step that needs it:

```yaml
- run: ./reply.sh "$BODY"
  env:
    BODY: ${{ github.event.comment.body }}
```

If it has to be saved, use a mark at the start and the end that [nobody can guess](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-commands#multiline-strings).

## When to turn it off

Do not. If the text is cleaned before, ignore just that line and say why.
