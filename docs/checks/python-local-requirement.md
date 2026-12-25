# python-local-requirement

Severity: error.

## What it finds

Lines of a requirements file with `file://` and a folder of someone's computer, or one where Conda builds its packages:

```
numpy @ file:///croot/numpy_and_numpy_base_1708638617955/work
```

Other folders, such as `/app`, are left out, because they can exist in the image where the project is installed.

## Why it matters

`pip install -r requirements.txt` stops with "No such file or directory" for everybody else. `pip freeze` writes these lines when a package was installed from a folder, which is how [Conda](https://github.com/conda/conda/issues/11580) installs many of them.

## How to fix it

Replace the line with the version, such as `numpy==1.26.4`. To write the whole list without folders:

```bash
pip list --format=freeze > requirements.txt
```

That list has every package that is installed, so check that it does not include more than the project needs.

## When to turn it off

If the file is only a record of one computer and nobody installs from it.
