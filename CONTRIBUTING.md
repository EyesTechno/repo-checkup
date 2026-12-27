# Contributing

Thanks for helping. You need Node.js 22.2 or later and git. Run `npm install` once, then `npm test`.

## Add a check

A check is three new files, named after its id. There is no list to update, so changes do not collide.

| File | What it holds |
| --- | --- |
| `checks/<id>.js` | The check |
| `test/checks/<id>.test.js` | Its tests |
| `docs/checks/<id>.md` | Its docs, with the same sections as the others |

`npm test` fails if something is missing. The id starts with what it is about: `workflow-`, `readme-`, `package-`, `git-`…

```js
import { WORKFLOWS } from "../src/workflow.js";

export default {
  id: "workflow-example",
  title: "What is wrong, in a few words",
  severity: "warning",
  files: WORKFLOWS,
  run({ files, file, has, paths }) {
    return [{ file: "path", line: 1, message: "What is wrong here.", fix: "What to do." }];
  },
};
```

The severity is one of these:

- `error`: it is broken or dangerous now.
- `warning`: it will cause trouble, or it is a needless risk.
- `note`: it would be better another way.

If some findings of a check are worse than others, give them their own `severity`.

If one mistake can cause many findings, give all of them the same `cause`, such as the name of the action. People see the first one, with a list of the other places.

`run` gets a context and returns a list of findings. It cannot read the disk, use the network or run programs.

- `files`: the files that match `files` in the check.
- `file(path)`: any other tracked file, or undefined.
- `has(path)`: if a file or folder is tracked.
- `paths`: every tracked path.
- `links`: the symbolic links, each with `path` and `target`.
- `submodules`: the paths of the submodules.
- `ignored`: the tracked paths that a `.gitignore` excludes.
- `ignoreRules(paths)`: a map from those paths to the rule that excludes them, as `file`, `line` and `pattern`.
- `ignores(path)`: if a `.gitignore` excludes a path, tracked or not.

A file has `path`, `text`, `lines`, `readable`, `executable`, `lineEnds` (the ones git stored: `lf`, `crlf`, `mixed` or null), and `yaml` and `json`. Those two have:

- `data`: the value, or null if it is not valid.
- `errors`: what is not valid, each with `message` and `line`.
- `line(["jobs", "test"])`: the line of a key, or of the closest parent that exists.
- `matches(["jobs", "test", "name"], /…/g)`: the matches inside a text, each with its line.

There are helpers in `src/workflow.js` and `src/markdown.js`. If several checks need another one, add a file called `src/<topic>-helpers.js`.

If a file is missing, use the path where it should be and leave out `line`.

## What makes a good check

- Every finding is worth fixing. When in doubt, say nothing.
- The message says what happens, and the fix says what to do.
- It never shows a value that could be secret.
- The tests also cover what must not be reported.
- It was tried on some real repositories: `node bin/repo-checkup.js ../other --only <id>`.

If another tool already does it better and people would use that tool anyway, it does not need to be here.

## Where the rest is

| File | What it does |
| --- | --- |
| `src/cli.js` | Reads the options of the command and prints the report |
| `src/mcp.js` | The MCP server, with one tool to check a repository and another to explain a check |
| `src/checkup.js` | Checks one repository. The command and the server both use it |
| `src/git.js` | All that is asked to git: the files, what they contain and what `.gitignore` excludes |
| `src/context.js` | What a check can see, made from that |
| `src/run.js` | Runs the checks, and puts together and in order what they find |
| `src/config.js`, `src/ignore.js` | The `.repo-checkup.yml` file and the comments that ignore a finding |
| `src/formats/` | How a report is written: text, JSON, SARIF and for GitHub Actions |

The tests of a check use files in memory, with `findings` and `lines` from `test/context.js`. The ones that need git make a real repository with `createRepo` from `test/repo.js`.

## Release a version

1. Put the version in `package.json`, `package-lock.json`, `manifest.json` and `server.json`, also in its address, and in the examples of the README. `npm test` fails if one of the first four is different.
2. Write what is new in `.github/release-notes/v<version>.md`. Without that file, the release lists the pull requests.
3. When it is merged and the tests pass, push the tag `v<version>` on that commit. The `Release` workflow tries the bundle on each system, creates the release and publishes it to the [MCP Registry](https://registry.modelcontextprotocol.io).

A published version cannot be changed or published again. To fix something, release another one.

## Before you open a pull request

- `npm test` passes.
- `node bin/repo-checkup.js --fail-on note` finds nothing here.
- One check or change per pull request.
