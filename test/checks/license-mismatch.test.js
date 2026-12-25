import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/license-mismatch.js";
import { findings } from "../context.js";

const MIT = "Permission is hereby granted, free of charge, to any person obtaining a copy\nof this software";
const BSD = "Redistribution and use in source and binary forms, with or without\nmodification, are permitted";
const GPL =
  "                    GNU GENERAL PUBLIC LICENSE\n                       Version 3, 29 June 2007\n";
const manifest = (license) => `{\n  "name": "a",\n  "license": ${JSON.stringify(license)}\n}`;
const of = (license, text, others) =>
  findings(check, { "package.json": manifest(license), LICENSE: text, ...others });

test("different licenses", () => {
  const [finding] = of("ISC", MIT);
  assert.equal(finding.file, "package.json");
  assert.equal(finding.line, 3);
  assert.match(finding.message, /is ISC, but LICENSE has the text of MIT/);
  assert.equal(of("BSD-3-Clause", BSD).length, 1);
  assert.equal(of("MIT", GPL).length, 1);
  assert.equal(of("GPL-2.0-only", GPL).length, 1);
});

test("the same license", () => {
  assert.deepEqual(of("MIT", MIT), []);
  assert.deepEqual(of("BSD-2-Clause", BSD), []);
  assert.deepEqual(of("BSD-3-Clause", `${BSD}\n* Neither the name of the owner`), []);
  for (const id of ["GPL-3.0", "GPL-3.0-only", "GPL-3.0-or-later", "GPL-3.0+"])
    assert.deepEqual(of(id, GPL), []);
});

test("licenses that are not known for sure", () => {
  assert.deepEqual(of("(MIT OR Apache-2.0)", MIT), []);
  assert.deepEqual(of("SEE LICENSE IN LICENSE", MIT), []);
  assert.deepEqual(of(undefined, MIT), []);
  assert.deepEqual(of({ type: "ISC" }, MIT), []);
  assert.deepEqual(of("ISC", "My own words"), []);
  assert.deepEqual(of("ISC", `${MIT}\n\n${BSD}`), [], "several texts in one file");
  assert.deepEqual(of("ISC", MIT, { "LICENSE-ISC": "" }), [], "several files");
  assert.deepEqual(findings(check, { "package.json": "{", LICENSE: MIT }), []);
});
