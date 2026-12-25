export const json = ({ findings, checks, version }) =>
  `${JSON.stringify({ version, checks: checks.map(({ id }) => id), findings }, null, 2)}\n`;
