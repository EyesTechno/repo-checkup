# workflow-removed-runner

Severity: error.

## What it finds

Jobs whose `runs-on` asks for an image that GitHub has removed, also when the name comes from the matrix. There is one finding for each image, at the first place where it is used:

| Image | Removed |
| --- | --- |
| `ubuntu-16.04` | [September 2021](https://github.com/actions/runner-images/issues/3287) |
| `windows-2016` | [March 2022](https://github.com/actions/runner-images/issues/4312) |
| `macos-10.15` | [December 2022](https://github.com/actions/runner-images/issues/5583) |
| `ubuntu-18.04` | [April 2023](https://github.com/actions/runner-images/issues/6002) |
| `macos-11` | [June 2024](https://github.com/actions/runner-images/issues/9255) |
| `macos-12` | [December 2024](https://github.com/actions/runner-images/issues/10721) |
| `ubuntu-20.04` | [April 2025](https://github.com/actions/runner-images/issues/11101) |
| `windows-2019` | [June 2025](https://github.com/actions/runner-images/issues/12045) |
| `macos-13` | [December 2025](https://github.com/actions/runner-images/issues/13046) |
| `macos-14` | [November 2026](https://github.com/actions/runner-images/issues/13518) |

The `-large` and `-xlarge` versions of the macOS images count too. Jobs with the label `self-hosted` or a runner group are left out.

## Why it matters

The job never runs. In a matrix, the other jobs work, so it is easy not to see that one system is no longer tested or released.

## How to fix it

```yaml
runs-on: ubuntu-latest
```

The [list of images](https://github.com/actions/runner-images#available-images) has the ones that exist today. With a newer image, some tools have other versions.

## When to turn it off

If you have your own runners and gave them one of these names, or use GitHub Enterprise Server.
