// Helpers for checks about licenses.

const FILE = /^(?:licen[sc]e|copying|unlicen[sc]e)(?:[-_.][^/]*)?$/i;

// The license files that GitHub looks at: those in the main folder.
export const licensePaths = (paths) => paths.filter((path) => FILE.test(path));

// A sentence that only the text of that license has.
const TEXTS = {
  MIT: /Permission is hereby granted, free of charge, to any person obtaining a copy of this software/i,
  ISC: new RegExp(
    "Permission to use, copy, modify, and/?(?:or)? ?distribute this software " +
      "for any purpose with or without fee is hereby granted, provided",
    "i",
  ),
  BSD: /Redistribution and use in source and binary forms, with or without modification, are permitted/i,
  "Apache-2.0": /Apache License,? Version 2\.0/i,
  "MPL-2.0": /Mozilla Public License,? Version 2\.0/i,
  "AGPL-3.0": /GNU AFFERO GENERAL PUBLIC LICENSE Version 3/i,
  "LGPL-2.1": /GNU LESSER GENERAL PUBLIC LICENSE Version 2\.1/i,
  "LGPL-3.0": /GNU LESSER GENERAL PUBLIC LICENSE Version 3/i,
  "GPL-2.0": /GNU GENERAL PUBLIC LICENSE Version 2/i,
  "GPL-3.0": /GNU GENERAL PUBLIC LICENSE Version 3/i,
  Unlicense: /This is free and unencumbered software released into the public domain/i,
};

// The licenses whose text is in a file, as SPDX ids.
export function licensesIn(text) {
  const plain = text.replace(/[\s*#>]+/g, " ");
  return Object.keys(TEXTS)
    .filter((id) => TEXTS[id].test(plain))
    .map((id) => {
      if (id !== "BSD") return id;
      return /Neither the name of/i.test(plain) ? "BSD-3-Clause" : "BSD-2-Clause";
    });
}
