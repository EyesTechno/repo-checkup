import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/license-placeholder.js";
import { findings, lines } from "../context.js";

const MIT =
  "\nPermission is hereby granted, free of charge, to any person obtaining a copy\n" +
  "of this software and associated files\n";
const BSD =
  "\nRedistribution and use in source and binary forms, with or without\nmodification, are permitted provided that\n";

test("templates that were not filled in", () => {
  const [finding] = findings(check, { LICENSE: `MIT License\n\nCopyright (c) [year] [fullname]\n${MIT}` });
  assert.equal(finding.line, 3);
  assert.match(finding.message, /\[year\] and \[fullname\]/);
  assert.deepEqual(lines(check, { "LICENSE.md": `Copyright <YEAR> <COPYRIGHT HOLDER>\n${MIT}` }), [1]);
  assert.deepEqual(lines(check, { "license.txt": `Copyright (c) 2026, [fullname]\r\n${BSD}` }), [1]);
});

test("licenses that are right", () => {
  assert.deepEqual(findings(check, { LICENSE: `Copyright (c) 2026 Ada <ada@example.com>\n${MIT}` }), []);
  assert.deepEqual(
    findings(check, { "a/LICENSE": `Copyright [year] [fullname]\n${MIT}` }),
    [],
    "not the main one",
  );
  assert.deepEqual(findings(check, { LICENSE: null }), []);
});

test("licenses of libraries below the one of the project", () => {
  const library = `Copyright (c) <year> <owner>\n${MIT}`;
  const [signed, open] = ["Copyright (c) 2026 Ada", "Copyright (c) [year] [fullname]"];
  assert.deepEqual(findings(check, { LICENSE: `${signed}\n${MIT}\n# A library\n\n${library}` }), []);
  const all = lines(check, { LICENSE: `${open}\n${MIT}\n# A library\n\n${library}` });
  assert.equal(all[0], 1);
});

test("licenses that have the gaps on purpose", () => {
  const apache =
    "Apache License\nVersion 2.0\n\n   Copyright [yyyy] [name of copyright owner]\n\nLicensed under\n";
  const gpl =
    "GNU GENERAL PUBLIC LICENSE\nVersion 3\n\n    Copyright (C) <year>  <name of author>\n\nThis program\n";
  assert.deepEqual(findings(check, { LICENSE: apache }), []);
  assert.deepEqual(findings(check, { LICENSE: gpl }), []);
  assert.deepEqual(
    findings(check, { LICENSE: `Copyright 2026 Ada\n${MIT}\n${"---\n".repeat(9)}${apache}` }),
    [],
  );
});
