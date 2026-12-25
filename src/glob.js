// Supports *, ?, ** and {a,b}. Paths always use forward slashes.
export function globToRegExp(glob) {
  let source = "";
  let braces = 0;
  for (let i = 0; i < glob.length; i++) {
    const char = glob[i];
    if (glob.startsWith("**/", i)) {
      source += "(?:.*/)?";
      i += 2;
      while (glob.startsWith("**/", i + 1)) i += 3;
    } else if (char === "*") {
      const deep = glob[i + 1] === "*";
      while (glob[i + 1] === "*") i++;
      source += deep ? ".*" : "[^/]*";
    } else if (char === "?") {
      source += "[^/]";
    } else if (char === "{") {
      source += "(?:";
      braces++;
    } else if (char === "}" && braces) {
      source += ")";
      braces--;
    } else if (char === "," && braces) {
      source += "|";
    } else {
      source += char.replace(/[\\^$.|+()[\]{}]/, "\\$&");
    }
  }
  return new RegExp(`^${source}${")".repeat(braces)}$`, "s");
}

export function matcher(globs) {
  const patterns = globs.map(globToRegExp);
  return (path) => patterns.some((pattern) => pattern.test(path));
}
