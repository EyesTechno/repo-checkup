import { SEVERITIES } from "./run.js";
import { isObject } from "./workflow.js";
import { parseYaml } from "./yaml.js";

export const CONFIG_FILE = ".repo-checkup.yml";

const isTextList = (value) => Array.isArray(value) && value.every((item) => typeof item === "string");

export function parseConfig(text, ids) {
  const config = { off: [], ignore: [], severity: {} };
  if (text === null) return config;

  const { data, errors } = parseYaml(text);
  const fail = (message) => {
    throw new Error(`${CONFIG_FILE}: ${message}`);
  };
  if (errors.length) fail(`${errors[0].message} (line ${errors[0].line})`);
  if (data === null) return config;
  if (!isObject(data)) fail('expected options such as "off" and "ignore"');

  for (const [key, value] of Object.entries(data)) {
    if (!Object.hasOwn(config, key)) fail(`unknown option "${key}"`);
    if (key === "severity") {
      if (!isObject(value)) fail('"severity" must have a check and its level on each line');
      const wrong = Object.values(value).some((level) => !SEVERITIES.includes(level));
      if (wrong) fail(`the levels of "severity" must be one of: ${SEVERITIES.join(", ")}`);
    } else if (!isTextList(value)) {
      fail(`"${key}" must be a list of texts`);
    }
    config[key] = value;
  }
  const unknown = [...config.off, ...Object.keys(config.severity)].find((id) => !ids.includes(id));
  if (unknown !== undefined) fail(`there is no check called "${unknown}"`);
  return config;
}
