# readme-unclosed-code

Severity: warning.

## What it finds

A block of code in the README that is still open when another one starts, or that is never closed and takes in the next titles.

It shows only the first of each README, because the rest are usually a result of it. It does not look at blocks inside lists or quotes, which also end when the list or the quote does.

## Why it matters

From that point, text shows as code and code shows as text, often until the end of the page.

## How to fix it

Close the block with the same mark that opens it, on a line of its own. To show a block inside another, [use more marks outside](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/creating-and-highlighting-code-blocks#fenced-code-blocks):

`````markdown
````markdown
```js
hello();
```
````
`````

## When to turn it off

There is no good reason. If it is wrong, please open an issue.
