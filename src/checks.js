import { readdir } from "node:fs/promises";

const FOLDER = new URL("../checks/", import.meta.url);

// Every file in checks/ is a check. There is no list to update.
export async function loadChecks() {
  const names = (await readdir(FOLDER)).filter((name) => name.endsWith(".js")).sort();
  return Promise.all(names.map(async (name) => (await import(new URL(name, FOLDER))).default));
}

export const docsUrl = (id) => `https://github.com/EyesTechno/repo-checkup/blob/main/docs/checks/${id}.md`;
