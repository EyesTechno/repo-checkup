import { isObject } from "./workflow.js";

const EXPRESSION = /\$\{\{([\s\S]*?)\}\}/g;

// An expression in lower case, with a['b'] as a.b, a[0] as a.* and empty texts.
export const normalize = (expression) =>
  expression
    .toLowerCase()
    .replace(/\[\s*'([\w-]+)'\s*\]/g, ".$1")
    .replace(/\[\s*(?:\d+|\*)\s*\]/g, ".*")
    .replace(/'(?:[^']|'')*'/g, "''");

// Every expression under a path as { text, line, path }. An "if" needs no ${{ }}.
export function expressions(file, value, path) {
  if (typeof value === "string") {
    if (path.at(-1) === "if" && !value.includes("${{")) {
      return [{ text: value, line: file.yaml.line(path), path }];
    }
    if (!value.includes("${{")) return [];
    return file.yaml.matches(path, EXPRESSION).map(({ match, line }) => ({ text: match[1], line, path }));
  }
  if (Array.isArray(value)) return value.flatMap((item, i) => expressions(file, item, [...path, i]));
  if (!isObject(value)) return [];
  return Object.entries(value).flatMap(([key, item]) => expressions(file, item, [...path, key]));
}
