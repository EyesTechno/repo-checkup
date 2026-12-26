# repo-checkup

Checks a local git repository, says what is wrong and how to fix it.

```bash
npx github:EyesTechno/repo-checkup
```

```
error .github/workflows/greet.yml:9 workflow-script-injection
  Anyone can choose the text of github.event.issue.title, and here it becomes part of the script, so they can run commands.
  Fix: Put the value in "env" and read the variable in the script, for example "$TITLE" with quotes.

warning README.md:3 readme-broken-link
  The link to "docs/guide.md" leads to a file that is not in the repository.
  Fix: Correct the path, or add the file to git. If it is a website, start it with https://.
```

It looks at GitHub Actions workflows, the README and the files in git. `--list` shows every check and `--explain <check>` says what it finds, why it matters and how to fix it, the same as [docs/checks](docs/checks). It needs Node.js 22.2 or later and git.

The aim is that every finding is worth fixing. If one is not, please [open an issue](https://github.com/EyesTechno/repo-checkup/issues).

## Options

| Option | What it does |
| --- | --- |
| `--format <name>` | `text`, `json`, `github` (annotations) or `sarif` |
| `--json` | The same as `--format json` |
| `--summary <file>` | Also add a Markdown table to a file, such as `"$GITHUB_STEP_SUMMARY"` |
| `--fail-on <level>` | Exit with 1 from this severity up: `note`, `warning`, `error` (default) or `never` |
| `--only <check>` | Run just this check; can be repeated |
| `--changed <commit>` | Report only the files that changed since a commit or a branch, such as `origin/main` |

With `--changed`, the checks still look at the whole repository. A change that breaks something in another file, such as a link to a file you delete, is not reported.

The exit code is 0 if all is fine, 1 if there are problems and 2 if the checkup could not run.

## In GitHub Actions

```yaml
permissions:
  contents: read

jobs:
  checkup:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: EyesTechno/repo-checkup@v0.2.0
        with:
          fail-on: warning
```

The summary of the job lists every problem. They are also annotations, which GitHub shows next to the changed lines of a pull request, but only the first 10 of each level.

New versions can add checks, so the example uses a fixed one. The [releases](https://github.com/EyesTechno/repo-checkup/releases) say what changes.

## Before each commit

With [pre-commit](https://pre-commit.com), in `.pre-commit-config.yaml`:

```yaml
repos:
  - repo: https://github.com/EyesTechno/repo-checkup
    rev: v0.2.0
    hooks:
      - id: repo-checkup
        args: [--fail-on, warning]
```

## As an MCP server

`repo-checkup mcp` lets an MCP client run the checks, over stdio:

```json
{
  "mcpServers": {
    "repo-checkup": {
      "command": "npx",
      "args": ["-y", "github:EyesTechno/repo-checkup", "mcp", "/path/to/repository"]
    }
  }
}
```

It has two tools, and both only read:

- `check_repository` returns the findings with their file, line, severity and fix, the most severe first and 20 at a time. It can run only some checks, or report only what changed since a commit.
- `explain_check` says what a check finds and how to fix it, or lists them all.

It can only read the repositories in the folders after `mcp`, or in the current one if there are none. A worktree also needs the folder of its main repository.

The findings quote file names and texts of the repository. In one you do not trust, they could try to give orders to the client.

## Change what it reports

In `.repo-checkup.yml`, at the top of the repository:

```yaml
off:
  - workflow-permissions
ignore:
  - vendor/**
severity:
  readme-broken-link: error
```

`severity` changes the level of a check to `note`, `warning` or `error`.

For a single line, add a comment to it, or alone on the line above:

```yaml
# repo-checkup-ignore: workflow-permissions
```

When a comment no longer hides anything, `unused-ignore` says so.

## What it does not do

- It never runs code from the repository, follows links out of it, uses the network or shows the value of a secret. `npx` and the action do use the network, to install it.
- It only sees files tracked by git, as they are on disk now. It does not read the history, or the settings on GitHub.
- It skips binary files, `node_modules`, and files over 1 MB, or 20 MB for `package-lock.json`.
- The repository's own config can turn checks off, so do not rely on it to judge code you do not trust. In that case, also run `npx` from another folder and pass the path, because npm reads the `.npmrc` of the current one.

## Other tools

This is a quick look at many things. For one of them in depth, use the tool made for it:

- [actionlint](https://github.com/rhysd/actionlint) for workflows: it checks the whole syntax, the types in expressions and the shell scripts.
- [zizmor](https://github.com/zizmorcore/zizmor) for the security of workflows: it has many more checks and can fix some problems.
- [Gitleaks](https://github.com/gitleaks/gitleaks) for secrets: it knows more formats and reads the history.
- [lychee](https://github.com/lycheeverse/lychee) for links, websites included.
- [OpenSSF Scorecard](https://github.com/ossf/scorecard) for the practices of a project on GitHub, such as reviews and branch protection.

If you already run actionlint and zizmor, turn off the `workflow-` checks here.

## Contributing

Each check is one file. [CONTRIBUTING.md](CONTRIBUTING.md) explains how to add one.

Released under the MIT License.
