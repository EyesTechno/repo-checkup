import { frontMatter } from "../src/front-matter-helpers.js";
import { isObject } from "../src/workflow.js";

const TYPES = ["checkboxes", "dropdown", "input", "markdown", "textarea", "upload"];

const isText = (value) => typeof value === "string" && value.trim() !== "";
const listOf = (value) => (Array.isArray(value) ? value : []);

// The keys that are not there, or that are not a text.
const missing = (data, keys) => keys.filter((key) => !isText(data?.[key]));

function repeated(values) {
  return values.findIndex((value, i) => value !== undefined && values.indexOf(value) < i);
}

function checkName(data, yaml, report) {
  if (!isText(data.name) || [...data.name.trim()].length >= 3) return;
  report(
    yaml.line(["name"]),
    `The name "${data.name}" is too short, so GitHub does not offer this template.`,
    "Use a name with at least 3 characters.",
  );
}

function checkTemplate(file, report) {
  const yaml = frontMatter(file.text);
  if (yaml?.errors.length) return;
  const keys = missing(yaml?.data, ["name", "about"]);
  if (keys.length) {
    report(
      1,
      `This template has no ${keys.map((key) => `"${key}"`).join(" and no ")}, which GitHub needs to offer it.`,
      'Start the file with "---", a line with "name:", one with "about:" and another "---".',
    );
  } else {
    checkName(yaml.data, yaml, report);
  }
}

function checkConfig({ yaml }, report) {
  listOf(yaml.data?.contact_links).forEach((link, i) => {
    const keys = missing(link, ["name", "url", "about"]);
    if (!keys.length) return;
    report(
      yaml.line(["contact_links", i]),
      `This contact link has no ${keys.map((key) => `"${key}"`).join(" and no ")}, which GitHub needs to show it.`,
      'Give every link a "name", a "url" and an "about".',
    );
  });
}

function checkOptions(field, path, yaml, report) {
  const options = field.attributes.options;
  const at = [...path, "attributes", "options"];
  if (!Array.isArray(options) || !options.length) {
    report(yaml.line(at), `This ${field.type} field has no options.`, 'Add a list called "options".');
    return;
  }
  const texts = options.map((option) => (field.type === "checkboxes" ? option?.label : option));
  const again = repeated(texts);
  if (again >= 0) {
    report(
      yaml.line([...at, again]),
      `The option "${texts[again]}" is repeated.`,
      "Remove one or change it.",
    );
  }
  const checkOption = field.type === "checkboxes" ? checkCheckbox : checkChoice;
  options.forEach((option, i) => checkOption(option, [...at, i], yaml, report));
}

function checkCheckbox(option, path, yaml, report) {
  if (isText(option?.label)) return;
  report(yaml.line(path), 'This checkbox has no "label".', 'Write it as "- label: the text".');
}

// One of the options of a dropdown.
function checkChoice(option, path, yaml, report) {
  // GitHub reads yes, no, on and off as true or false too.
  const [found] = yaml.matches(path, /^(?:true|false|yes|no|on|off)$/gi);
  if (found) {
    report(
      found.line,
      `GitHub reads the option ${found.match[0]} as true or false, not as text.`,
      `Write it as "${found.match[0]}", with quotes.`,
    );
  } else if (/^none$/i.test(option)) {
    report(
      yaml.line(path),
      `"${option}" is reserved by GitHub and cannot be an option.`,
      "Remove it: GitHub adds it when the field is not required. Or use other words.",
    );
  }
}

function checkField(field, path, yaml, report) {
  if (!TYPES.includes(field?.type)) {
    const what =
      field?.type === undefined ? "has no type" : `has the type "${field.type}", which does not exist`;
    report(yaml.line([...path, "type"]), `This field ${what}.`, `Use one of: ${TYPES.join(", ")}.`);
    return;
  }
  const key = field.type === "markdown" ? "value" : "label";
  if (!isText(field.attributes?.[key])) {
    report(
      yaml.line([...path, "attributes", key]),
      `This ${field.type} field has no text in "${key}".`,
      `Add "${key}" inside "attributes".`,
    );
    return;
  }
  if (field.id !== undefined && !/^[\w-]+$/.test(field.id)) {
    report(
      yaml.line([...path, "id"]),
      `The id "${field.id}" has characters that GitHub does not accept.`,
      "Use only letters, numbers, - and _.",
    );
  }
  if (["dropdown", "checkboxes"].includes(field.type)) checkOptions(field, path, yaml, report);
}

function checkForm({ yaml }, report) {
  const { data } = yaml;
  const keys = missing(data, ["name", "description"]);
  if (!listOf(data?.body).length) keys.push("body");
  if (keys.length) {
    report(
      1,
      `This form has no ${keys.map((key) => `"${key}"`).join(" and no ")}, which GitHub needs to show it.`,
      'A form needs "name" and "description", which are texts, and "body", a list of fields.',
    );
  }
  if (!isObject(data)) return;
  checkName(data, yaml, report);

  const body = listOf(data.body);
  body.forEach((field, i) => checkField(field, ["body", i], yaml, report));
  if (body.length && body.every((field) => field?.type === "markdown")) {
    report(
      yaml.line(["body"]),
      "This form only has text, with nothing to fill in.",
      "Add a field, such as a textarea.",
    );
  }
  checkRepeated(body, yaml, report);
}

// Two fields that GitHub cannot tell apart.
function checkRepeated(body, yaml, report) {
  const inputs = body.map((field) => (field?.type === "markdown" ? undefined : field));
  const id = repeated(inputs.map((field) => field?.id));
  if (id >= 0) {
    report(
      yaml.line(["body", id, "id"]),
      `The id "${body[id].id}" is repeated.`,
      "Give each field its own id.",
    );
  }
  // An id is enough to tell apart two fields with the same label.
  const label = repeated(
    inputs.map((field) => (field?.id === undefined ? field?.attributes?.label : undefined)),
  );
  if (label >= 0) {
    report(
      yaml.line(["body", label, "attributes", "label"]),
      `Two fields have the label "${body[label].attributes.label}" and no id.`,
      "Change one of the labels, or give each field an id.",
    );
  }
}

function check(file) {
  const findings = [];
  const report = (line, message, fix) => findings.push({ file: file.path, line, message, fix });
  const name = file.path.split("/").pop().toLowerCase();
  if (!file.readable || name === "readme.md") return [];

  if (name.endsWith(".md")) {
    checkTemplate(file, report);
  } else if (file.yaml.errors.length) {
    const [{ message, line }] = file.yaml.errors;
    // GitHub accepts a key written twice.
    if (!/must be unique/.test(message))
      report(line, `This is not valid YAML: ${message}`, "Correct the YAML.");
  } else if (/^config\.ya?ml$/.test(name)) {
    checkConfig(file, report);
  } else {
    checkForm(file, report);
  }
  return findings;
}

export default {
  id: "issue-template-invalid",
  title: "Issue template or form that GitHub does not accept",
  severity: "error",
  files: [".github/ISSUE_TEMPLATE/*.{md,yml,yaml}"],
  run: ({ files }) => files.flatMap(check),
};
