import { isAlias, isMap, isScalar, isSeq, LineCounter, parseDocument, visit } from "yaml";

// The first alias inside of the value that it repeats, as in "a: &a [*a]". It has no end.
function findEndlessAlias(doc) {
  let found = null;
  visit(doc, {
    Alias(_, alias, parents) {
      if (parents.includes(alias.resolve(doc))) {
        found = alias;
        return visit.BREAK;
      }
    },
  });
  return found;
}

// The value of the document, or null and the errors that do not let read it.
function readData(doc, lineAt) {
  const errors = doc.errors.map((error) => ({ message: error.message, line: lineAt(error.pos[0]) }));
  const endless = findEndlessAlias(doc);
  if (endless) {
    errors.push({ message: "An alias is inside of the value that it repeats", line: lineAt(endless.range[0]) });
  }
  if (errors.length) return { data: null, errors };
  try {
    return { data: doc.toJS(), errors };
  } catch (error) {
    return { data: null, errors: [{ message: error.message, line: 1 }] };
  }
}

// Goes down a path of keys and indexes. `node` is the value there, and `place` its key
// or list item, or the one of the closest parent if it does not exist.
function locate(doc, path) {
  const resolve = (node) => (isAlias(node) ? node.resolve(doc) : node);
  let node = resolve(doc.contents);
  let place = node;
  for (const key of path) {
    if (isMap(node)) {
      const pair = node.items.find((item) => String(item.key?.value ?? item.key) === String(key));
      if (!pair) return { place, found: false };
      place = pair.key;
      node = resolve(pair.value);
    } else if (isSeq(node) && node.items[key]) {
      place = node.items[key];
      node = resolve(place);
    } else {
      return { place, found: false };
    }
  }
  return { place, node, found: true };
}

// Parsed YAML that remembers where each value is. A path is a list of keys and
// indexes, such as ['jobs', 'test', 'steps', 0, 'run'].
export function parseYaml(text) {
  const counter = new LineCounter();
  const doc = parseDocument(text, { lineCounter: counter, prettyErrors: false, logLevel: "silent" });
  const lineAt = (offset) => counter.linePos(offset).line;
  return {
    ...readData(doc, lineAt),
    // The line of a key or list item, or of the closest parent that exists.
    line(path) {
      const { place } = locate(doc, path);
      return place?.range ? lineAt(place.range[0]) : 1;
    },
    // Every match of a global regular expression in a text value, with its line.
    matches(path, regexp) {
      const { node, found } = locate(doc, path);
      if (!found || !isScalar(node) || !node.range) return [];
      const source = text.slice(node.range[0], node.range[1]);
      return [...source.matchAll(regexp)].map((match) => ({
        match,
        line: lineAt(node.range[0] + match.index),
      }));
    },
  };
}

// The same for JSON. JSON.parse decides if it is valid; the YAML parser, which
// also reads JSON, only gives the lines.
export function parseJson(text) {
  const located = parseYaml(text);
  try {
    return { ...located, data: JSON.parse(text), errors: [] };
  } catch {
    // The parser's own message quotes the text, which could be a secret.
    return {
      ...located,
      data: null,
      errors: [{ message: "Invalid JSON", line: located.errors[0]?.line ?? 1 }],
    };
  }
}
