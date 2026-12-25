import { parseYaml } from "./yaml.js";

// The YAML between the two "---" at the top of a Markdown file, or null if it
// has none. The lines are those of the file.
export function frontMatter(text) {
  const block = /^---[ \t]*\r?\n(?:[\s\S]*?\r?\n)??(?=---[ \t]*(?:\r?\n|$))/.exec(text);
  return block && parseYaml(block[0]);
}
