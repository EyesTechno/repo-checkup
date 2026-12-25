import { parseYaml } from "./yaml.js";

export const CONFIG_FILE = ".repo-checkup.yml";

const isTextList = (value) => Array.isArray(value) && value.every((item) => typeof item === "string");

export function parseConfig(text, ids) {
  const config = { off: [], ignore: [] };
  if (text === null) return config;

  const { data, errors } = parseYaml(text);
  const fail = (message) => {
    throw new Error(`${CONFIG_FILE}: ${message}`);
  };
  if (errors.length) fail(`${errors[0].message} (line ${errors[0].line})`);
  if (data === null) return config;
  if (typeof data !== "object" || Array.isArray(data)) fail('expected "off" and "ignore" lists');

  for (const [key, value] of Object.entries(data)) {
    if (!Object.hasOwn(config, key)) fail(`unknown option "${key}"`);
    if (!isTextList(value)) fail(`"${key}" must be a list of texts`);
    config[key] = value;
  }
  const unknown = config.off.find((id) => !ids.includes(id));
  if (unknown !== undefined) fail(`there is no check called "${unknown}"`);
  return config;
}
