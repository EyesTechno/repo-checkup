# readme-broken-table

Severity: warning.

## What it finds

Tables in the README whose first row and the line of hyphens below it have different numbers of columns.

The other rows can have more or fewer cells: GitHub adds or drops them.

## Why it matters

GitHub does not see a table at all, and shows one paragraph full of `|`. It is part of the [rules of its Markdown](https://github.github.com/gfm/#tables-extension-).

## How to fix it

```markdown
| Name | Default |
| ---- | ------- |
| size | `s\|m`  |
```

A `|` inside a cell needs a `\` before it, even in code.

## When to turn it off

If the README is shown by another program that accepts these tables.
