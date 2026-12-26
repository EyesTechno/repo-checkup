# package-bin-shebang

Severity: error.

## What it finds

JavaScript files in `bin` of a `package.json` that do not start with `#!`. Packages for tests, examples and templates are left out, and so are private packages in a project that uses pnpm or a modern Yarn, which start these files with Node.js anyway.

## Why it matters

On Linux and macOS the first line of a program says what runs it. Without it, the shell takes the JavaScript as its own commands and fails with errors such as `syntax error near unexpected token`. On Windows it works, because npm creates another file to start it, so the error is easy to miss.

The [npm documentation](https://docs.npmjs.com/cli/configuring-npm/package-json#bin) asks for this line.

## How to fix it

Make this the first line of the file, with nothing before it:

```js
#!/usr/bin/env node
```

npm marks the file as a program when it installs the package.

## When to turn it off

If `bin` is only read by another tool, such as one that packs the program into one file.
