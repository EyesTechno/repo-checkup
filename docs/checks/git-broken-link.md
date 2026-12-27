# git-broken-link

Severity: warning.

## What it finds

Symbolic links that lead to:

- a path that is not in the repository,
- a place outside the repository, such as `../../other`,
- a folder of someone's computer, such as `/Users/ana/file`,
- a name that ends with a new line, which happens when a tool writes the target as if it were a text file.

All the links that leave the repository are one finding, and so are all the ones to someone's computer.

Links to other absolute paths, such as `/dev/null`, are left out because they can be on purpose. So are links in folders for tests, and links to something that `.gitignore` excludes, because a build can create it.

## Why it matters

Git stores the path of the link, not what it leads to. The link works for whoever made it and is broken in every other clone.

## How to fix it

Make the link again with a relative path, starting from the folder of the link:

```bash
ln -sf ../shared/config.json config.json
```

If it leads to something outside the repository, copy the file instead.

## When to turn it off

If the repository is always cloned next to the others it links to. Ignore just those links.
