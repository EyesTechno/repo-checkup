# license-placeholder

Severity: warning.

## What it finds

A MIT, ISC or BSD license in the main folder whose copyright line still has the gaps of the template, such as `[year]`, `[fullname]` or `<COPYRIGHT HOLDER>`.

In Apache and GNU licenses those words are part of the text, as an example, and are not reported. Neither are the licenses of libraries below a copyright line that is filled in.

## Why it matters

These licenses ask others to keep the copyright notice. If it has no name, nobody knows who gives the permission.

## How to fix it

```text
Copyright (c) 2026 Ada Lovelace
```

## When to turn it off

If the repository is itself a template and whoever uses it has to fill in the gaps.
