# readme-from-template

Severity: note.

## What it finds

A README that still starts with the text of the tool that created the project: Create React App, create-next-app, Vite, Nuxt, Astro, Expo, React Native, Svelte or Rails.

It only compares the first lines. With another title it says nothing, even if the rest is the same.

## Why it matters

The page of the repository explains the tool and not the project. A README is [often the first thing people see](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes).

## How to fix it

Start with the name of the project, what it does and how to use it. The instructions of the tool can stay below, if they help.

## When to turn it off

If the repository is a template or a test.
