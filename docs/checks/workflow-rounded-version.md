# workflow-rounded-version

Severity: error.

## What it finds

Versions without quotes that change when YAML reads them as a number, such as `python-version: 3.10`. It looks at inputs and variables of `env` whose name ends in `version`, and at values of the matrix whose name says that they are a version.

`20.0` is not reported, because `20` usually means the same. `3.0` is, but only for Ruby, where `3` is the newest 3.

## Why it matters

A number has no zeros at the end, so `3.10` is `3.1` and `1.20` is `1.2`. The job fails, or tests an old version and nobody notices. [setup-go](https://github.com/actions/setup-go#usage) and an [issue of the runner](https://github.com/actions/runner/issues/849) explain it.

## How to fix it

```yaml
strategy:
  matrix:
    python-version: ["3.9", "3.10"]
```

## When to turn it off

Never. The quotes change nothing in the other versions.
