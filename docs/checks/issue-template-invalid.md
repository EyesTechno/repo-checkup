# issue-template-invalid

Severity: error.

## What it finds

In `.github/ISSUE_TEMPLATE`:

- Templates (`.md`) without `name` or `about` at the top.
- Forms (`.yml`) without `name`, `description` or `body`, or with nothing to fill in.
- Names of fewer than 3 characters.
- Fields with an unknown type, no label, an id that is repeated or not valid, or the same label as another field when neither has an id.
- Options that are missing, repeated, called `None`, or that YAML reads as true or false, such as `Yes`.
- Contact links in `config.yml` without `name`, `url` or `about`.

It does not look for keys that GitHub does not know, or for words it does not allow in labels.

## Why it matters

GitHub does not offer a template it cannot read. Nobody gets a warning: people who open an issue just do not see it. The rules are in GitHub's docs about [templates](https://docs.github.com/en/communities/using-templates-to-encourage-useful-issues-and-pull-requests/about-issue-and-pull-request-templates), [forms](https://docs.github.com/en/communities/using-templates-to-encourage-useful-issues-and-pull-requests/syntax-for-issue-forms) and their [errors](https://docs.github.com/en/communities/using-templates-to-encourage-useful-issues-and-pull-requests/common-validation-errors-when-creating-issue-forms).

## How to fix it

A template starts like this:

```markdown
---
name: Bug report
about: Something does not work
---
```

And a form like this:

```yaml
name: Bug report
description: Something does not work
body:
  - type: textarea
    id: what-happened
    attributes:
      label: What happened?
```

## When to turn it off

If the folder has Markdown files that are not templates, ignore those files.
