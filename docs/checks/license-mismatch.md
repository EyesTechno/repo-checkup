# license-mismatch

Severity: warning.

## What it finds

A main `package.json` that names one license when the license file has the text of another.

It only compares when both are clear: one license file, with one known text, and one name from the [SPDX list](https://spdx.org/licenses/). It knows MIT, ISC, BSD, Apache 2.0, MPL 2.0, Unlicense and the GNU licenses.

## Why it matters

npm and the tools that review licenses read `package.json`, and GitHub reads the file. People get two different answers about what they may do. It often happens because `npm init` writes `ISC` if nobody changes it.

## How to fix it

Decide which license the project has and correct the other place:

```json
{
  "license": "MIT"
}
```

## When to turn it off

If the package has a different license from the rest of the repository on purpose. Then it is clearer to put its own license file next to it.
