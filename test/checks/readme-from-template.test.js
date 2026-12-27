import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/readme-from-template.js";
import { findings } from "../context.js";

const of = (text) => findings(check, { "README.md": text });

test("the text of a generator", () => {
  const starts = {
    Vite: "# React + TypeScript + Vite\n\nThis template provides a minimal setup to get React working\n",
    "Create React App":
      "# Getting Started with Create React App\n\nThis project was bootstrapped with " +
      "[Create React App](https://github.com/facebook/create-react-app).\n",
    "create-next-app":
      "This is a [Next.js](https://nextjs.org) project bootstrapped with " +
      "[`create-next-app`](https://nextjs.org/docs).\n",
    Astro: "# Astro Starter Kit: Minimal\r\n\r\n```sh\r\nnpm create astro@latest\r\n```\r\n",
    Svelte:
      "# sv\n\nEverything you need to build a Svelte project, powered by [`sv`](https://github.com/sveltejs/cli).\n",
    Rails:
      "# README\n\nThis README would normally document whatever steps are necessary to get the\napplication up\n",
  };
  for (const [name, text] of Object.entries(starts)) {
    const found = of(text);
    assert.equal(found.length, 1, name);
    assert.ok(found[0].message.includes(name));
  }
});

test("a README somebody wrote", () => {
  assert.deepEqual(
    of("# My shop\n\nThis project was bootstrapped with [Create React App](https://example.com).\n"),
    [],
  );
  assert.deepEqual(of("# React + Vite\n\nMy notes about using both.\n"), []);
  assert.deepEqual(of("# README\n\nMy project\n"), []);
  assert.deepEqual(of(""), []);
});
