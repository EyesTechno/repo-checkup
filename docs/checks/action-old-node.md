# action-old-node

Severity: warning.

## What it finds

Actions with `using: node12`, `node16` or `node20`, except in folders such as `fixtures`, where only a test reads them.

## Why it matters

GitHub [removed Node.js 20](https://github.blog/changelog/2026-09-23-node-20-is-no-longer-available-in-github-actions/) from its runners in September 2026, and the older ones before. These actions now run with Node.js 24, which nobody may have tried with their code.

## How to fix it

Run the tests of the action with Node.js 24, and then change it:

```yaml
runs:
  using: node24
  main: dist/index.js
```

Runners of your own need a version that has Node.js 24, and it does not work on macOS 13.4 or earlier.

## When to turn it off

If the action is only for GitHub Enterprise Server with older runners.
