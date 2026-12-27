// Joins the findings that are corrected together, so that one mistake does not fill the whole report.

const MAX_PLACES = 5;

// Where a finding is, seen from another one: "line 7", "a.yml:7" or "a.yml".
function placeOf({ file, line }, first) {
  if (!line) return file;
  return file === first.file ? `line ${line}` : `${file}:${line}`;
}

// The end of the message of a finding that stands for others too.
function aboutOthers(first, others) {
  // Two of them can be in the same line.
  const all = new Set(others.map((other) => placeOf(other, first)));
  all.delete(placeOf(first, first));
  if (!all.size) return "";
  const places = [...all].slice(0, MAX_PLACES);
  const left = all.size - places.length;
  if (left) places.push(left === 1 ? "1 more place" : `${left} more places`);
  const last = places.pop();
  return ` The same happens in ${places.length ? `${places.join(", ")} and ${last}` : last}.`;
}

// Findings of a check with the same "cause" and severity become the first one, which says where the others are.
export function joinCauses(findings) {
  const groups = Map.groupBy(findings, (finding) => {
    const { check, severity, cause } = finding;
    return cause === undefined ? finding : JSON.stringify([check, severity, cause]);
  });
  return [...groups.values()].map(([first, ...others]) => {
    const { cause, ...finding } = first;
    return { ...finding, message: first.message + aboutOthers(first, others) };
  });
}
