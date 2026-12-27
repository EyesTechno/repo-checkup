import { jobs, triggers, WORKFLOWS } from "../src/workflow.js";

const FIX = 'Add "permissions:" with "contents: read" at the top, and give a job more only if it needs it.';

function check(file) {
  const { data, line } = file.yaml;
  if (!data) return [];
  const all = jobs(file);

  const open = [{ value: data.permissions, path: ["permissions"] }]
    .concat(all.map(({ job, path }) => ({ value: job.permissions, path: [...path, "permissions"] })))
    .filter(({ value }) => value === "write-all")
    .map(({ path }) => ({
      file: file.path,
      line: line(path),
      severity: "warning",
      message: "The token can write to everything in the repository.",
      fix: 'Replace "write-all" with only the permissions that are used, for example "contents: read".',
    }));

  // A reusable workflow gets the permissions of the one that calls it.
  const events = triggers(file);
  const reusable = events.length === 1 && events[0] === "workflow_call";
  const unlimited = all.filter(({ job }) => job.permissions === undefined);
  if (reusable || data.permissions !== undefined || !unlimited.length) return open;

  const names = unlimited.map(({ id }) => `"${id}"`).join(", ");
  return [
    ...open,
    {
      file: file.path,
      line: line(unlimited[0].path),
      message: `No permissions are set for ${names}, so a setting of the repository decides if the token can write.`,
      fix: FIX,
      cause: "no permissions",
    },
  ];
}

export default {
  id: "workflow-permissions",
  title: "Workflow that does not limit its token",
  severity: "note",
  files: WORKFLOWS,
  run: ({ files }) => files.flatMap(check),
};
