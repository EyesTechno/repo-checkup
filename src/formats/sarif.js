import { docsUrl } from "../checks.js";

export function sarif({ findings, checks, version }) {
  const rules = checks.map(({ id, title, severity }) => ({
    id,
    shortDescription: { text: title },
    helpUri: docsUrl(id),
    defaultConfiguration: { level: severity },
  }));
  const results = findings.map(({ check, severity, file, line, message, fix }) => ({
    ruleId: check,
    ruleIndex: checks.findIndex(({ id }) => id === check),
    level: severity,
    message: { text: `${message} Fix: ${fix}` },
    locations: [
      {
        physicalLocation: {
          artifactLocation: { uri: file.split("/").map(encodeURIComponent).join("/") },
          region: { startLine: line ?? 1 },
        },
      },
    ],
  }));
  const driver = {
    name: "repo-checkup",
    version,
    informationUri: "https://github.com/EyesTechno/repo-checkup",
    rules,
  };
  const log = {
    $schema: "https://json.schemastore.org/sarif-2.1.0.json",
    version: "2.1.0",
    runs: [{ tool: { driver }, results }],
  };
  return `${JSON.stringify(log, null, 2)}\n`;
}
