import { READMES } from "../src/link-helpers.js";

// How the README of each generator starts, before anybody changes it.
const STARTS = {
  "Create React App": [
    "# Getting Started with Create React App",
    "This project was bootstrapped with [Create React App]",
  ],
  "create-next-app": [
    "This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`]",
  ],
  Vite: [
    /^# (?:React|Vue 3|Svelte|Preact|Qwik|Lit|Solid)(?: \+ (?:TypeScript|TS))? \+ Vite$/,
    "This template ",
  ],
  Nuxt: ["# Nuxt Minimal Starter", "Look at the [Nuxt documentation]"],
  Astro: [/^# Astro Starter Kit: \w+$/, "```sh"],
  Expo: ["# Welcome to your Expo app 👋", "This is an [Expo](https://expo.dev) project created with"],
  "React Native": ["This is a new [**React Native**](https://reactnative.dev) project, bootstrapped using"],
  Svelte: [/^# (?:sv|create-svelte)$/, "Everything you need to build a Svelte project"],
  Rails: ["# README", "This README would normally document whatever steps are necessary to get the"],
};

const isStart = (line, start) => (typeof start === "string" ? line?.startsWith(start) : start.test(line));

function generatorOf({ lines }) {
  const written = lines.map((line) => line.trim()).filter(Boolean);
  return Object.keys(STARTS).find((name) => STARTS[name].every((start, i) => isStart(written[i], start)));
}

export default {
  id: "readme-from-template",
  title: "README that is still the one of a project generator",
  severity: "note",
  files: READMES,
  run: ({ files }) =>
    files.flatMap((file) => {
      const name = generatorOf(file);
      if (!name) return [];
      return [
        {
          file: file.path,
          line: 1,
          message: `The README starts with the text of ${name}, so it does not say what this project is.`,
          fix: "Start with the name of the project, what it does and how to use it.",
        },
      ];
    }),
};
