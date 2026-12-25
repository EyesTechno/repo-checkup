# license-missing

Severity: warning.

## What it finds

A main `package.json`, `Cargo.toml` or `pyproject.toml` that names a license when there is no license file in the main folder, which is where GitHub looks for it. The file can be `LICENSE`, `LICENCE`, `COPYING` or `UNLICENSE`, with any ending, or a `LICENSES` folder.

It says nothing about repositories that do not name any license, because that can be on purpose, or about a `package.json` with `"private": true` or `"license": "UNLICENSED"`.

## Why it matters

GitHub does not show the license, and tools that review licenses do not find it. Many licenses, MIT among them, also ask for their text to go with the code. See [Licensing a repository](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository).

## How to fix it

Copy the text from [choosealicense.com](https://choosealicense.com) to a file called `LICENSE` and write the year and the name.

## When to turn it off

If the text is in another place that your users already know.
