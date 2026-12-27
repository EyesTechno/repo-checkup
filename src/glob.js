// Patterns for paths, as a list of parts. A text is itself. The others are these
// marks, whose value is the same in a regular expression.
export const ONE = { source: "[^/]" };
export const NAME = { source: "[^/]*" };
export const PATH = { source: ".*" };
export const FOLDERS = { source: "(?:.*/)?" };
const OPEN = { source: "(?:" };
const OR = { source: "|" };
const CLOSE = { source: ")" };

const escape = (text) => text.replace(/[\\^$.|?*+()[\]{}]/g, "\\$&");

// The longest text that every path has to contain. Texts between braces do not count.
function neededText(parts) {
  let depth = 0;
  let longest = "";
  let text = "";
  for (const part of parts) {
    if (part === OPEN) depth++;
    if (part === CLOSE) depth--;
    text = typeof part === "string" && depth === 0 ? text + part : "";
    if (text.length > longest.length) longest = text;
  }
  return longest;
}

// The function that says if the parts cover a whole path.
export function compile(parts) {
  // Most paths can be left out in this way, which is much faster.
  const needed = neededText(parts);
  const covers = compileAll(parts);
  return (path) => path.includes(needed) && covers(path);
}

function compileAll(parts) {
  // Each mark multiplies the ways that a regular expression can try, so *a*a*a*a*a*a*b
  // could take years. With two it is fast, and almost every pattern has less.
  const marks = parts.filter((part) => [NAME, PATH, FOLDERS, OPEN].includes(part));
  if (marks.length > 2 || parts.length > 1000) return walker(steps(parts));
  const regexp = new RegExp(`^(?:${parts.map((part) => part.source ?? escape(part)).join("")})$`, "s");
  return (path) => regexp.test(path);
}

// A step is a character, ONE, NAME, PATH, or a list of the positions where it goes on.
function steps(parts) {
  const all = [];
  const groups = [];
  for (const part of parts) {
    if (typeof part === "string") {
      for (const char of part.split("")) all.push(char);
    } else if (JUMPS.has(part)) {
      JUMPS.get(part)(all, groups);
    } else {
      all.push(part);
    }
  }
  return all;
}

// The marks that need a list of positions. A group is an open brace: where each of its
// options starts, and the steps at the end of an option, which jump to after the group.
const JUMPS = new Map([
  [FOLDERS, addFolders],
  [OPEN, openGroup],
  [OR, startOption],
  [CLOSE, closeGroup],
]);

function addFolders(all) {
  const inside = all.length + 1;
  const after = all.length + 3;
  all.push([inside, after], PATH, "/");
}

function openGroup(all, groups) {
  const options = [all.length + 1];
  groups.push({ options, ends: [] });
  all.push(options);
}

function startOption(all, groups) {
  const { options, ends } = groups.at(-1);
  const end = [];
  ends.push(end);
  all.push(end);
  options.push(all.length);
}

function closeGroup(all, groups) {
  for (const end of groups.pop().ends) end.push(all.length);
}

// Reads the path once and keeps every step it can be at, so the time only depends
// on how long the path and the pattern are.
function walker(all) {
  const seen = new Uint32Array(all.length + 1);
  let round = 0;

  function add(places, first) {
    const pending = [first];
    while (pending.length) {
      const at = pending.pop();
      if (seen[at] === round) continue;
      seen[at] = round;
      const step = all[at];
      if (Array.isArray(step)) {
        for (const next of step) pending.push(next);
      } else {
        places.push(at);
        // These two can also be empty.
        if (step === NAME || step === PATH) pending.push(at + 1);
      }
    }
    return places;
  }

  return (path) => {
    round++;
    let places = add([], 0);
    for (let i = 0; i < path.length && places.length; i++) {
      const next = [];
      round++;
      for (const at of places) {
        const step = all[at];
        if (step === path[i] || (step === ONE && path[i] !== "/")) add(next, at + 1);
        else if (step === PATH || (step === NAME && path[i] !== "/")) add(next, at);
      }
      places = next;
    }
    return places.includes(all.length);
  };
}

// The pieces of a pattern: "**/", even repeated, some asterisks, or one character.
const PIECES = /(?:\*\*\/)+|\*+|[^]/g;
const MARKS = { "*": NAME, "?": ONE, "{": OPEN };
const MARKS_IN_BRACES = { ...MARKS, ",": OR, "}": CLOSE };

function partOf(piece, inBraces) {
  if (piece.startsWith("**")) return piece.endsWith("/") ? FOLDERS : PATH;
  const marks = inBraces ? MARKS_IN_BRACES : MARKS;
  return marks[piece] ?? piece;
}

// Supports *, ?, ** and {a,b}. Paths always use forward slashes.
function parse(glob) {
  const parts = [];
  let braces = 0;
  for (const [piece] of glob.matchAll(PIECES)) {
    const part = partOf(piece, braces > 0);
    if (part === OPEN) braces++;
    if (part === CLOSE) braces--;
    parts.push(part);
  }
  // Braces that nobody closes end with the pattern.
  return [...parts, ...Array(braces).fill(CLOSE)];
}

export function matcher(globs) {
  const patterns = globs.map((glob) => compile(parse(glob)));
  return (path) => patterns.some((covers) => covers(path));
}
