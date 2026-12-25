# workflow-invalid-cron

Severity: error.

## What it finds

Schedules in `on.schedule` that:

- do not have five fields, or have a value that is not possible, such as the hour 24
- use what GitHub does not support, such as `@daily` or a field for the seconds
- never happen, such as 30 February

## Why it matters

GitHub rejects the workflow if the schedule is not valid, and then its other events do not start it either. A day that does not exist gives no error at all.

## How to fix it

The [five fields](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule) are minute, hour, day of the month, month and day of the week:

```yaml
on:
  schedule:
    - cron: "17 4 * * 1"
```

## When to turn it off

Never.
