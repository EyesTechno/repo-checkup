# readme-local-link

Severity: error.

## What it finds

Links and images in the README that start with `file:` or with the letter of a drive, such as `C:\`, and images that load from `localhost`.

Links to pages on `localhost` are not reported, because a README often tells people to open one after starting the project. A path such as `/Users/ada/logo.png` is for [readme-broken-link](readme-broken-link.md).

## Why it matters

The link works for the person who wrote it and for nobody else. It can also show the name of their user.

## How to fix it

Add the file to the repository and use a [relative path](https://docs.github.com/en/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax#relative-links):

```markdown
![The main page](docs/main-page.png)
```

## When to turn it off

There is no good reason, unless the README explains links of this kind. Then ignore that line.
