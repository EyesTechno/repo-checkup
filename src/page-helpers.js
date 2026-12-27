// Helpers for checks about the Markdown files of folders.
import { isTest } from "./path-helpers.js";

// Code of others, texts for a website and models for other projects. Their links start
// in another place.
const ELSEWHERE =
  /(^|\/)(vendor|vendored|third[_-]?party|3rd[_-]?party|externals?|extern|deps|content|website|templates?)\//i;

export const isFromElsewhere = (path) => ELSEWHERE.test(path);

// Folders that appear when somebody builds the project or runs it, such as dist/ or .cache/.
const BUILT = /(^|\/)(dist|build|out|output|target|node_modules|\.[\w-]+)(\/|$)/;

export const isBuilt = (path) => BUILT.test(path);

// Texts about the past, such as CHANGELOG.md or archive/plan.md. Nobody corrects them when a file moves.
const RECORD = /(^|\/)(archived?|old|legacy|change-?logs?|history|news|release-?notes?)([-_.][^/]*)?(\/|\.md$)/i;

// The folders of texts about what somebody decided or saw one day, such as docs/plans/login.md.
const MOMENT = /(^|\/)(adrs?|audits?|decisions?|designs?|plans?|proposals?|rfcs?)\//i;

// A date in the name of a file or a folder, such as 2026-05-30-login.md or 2026-05/login.md.
const DATED = /(?<!\d)20\d\d-(?:0[1-9]|1[0-2])(?!\d)/;

// GitHub shows these on other pages, where their links start in another place.
const FORM = /(^|\/)(issue_template|pull_request_template)(\/|\.md$)/i;

// The programs that make a website read the settings of a page between --- at its top.
export const isForWebsite = ({ text }) => /^---\r?\n/.test(text);

const isRecord = (path) => [RECORD, MOMENT, DATED].some((kind) => kind.test(path));

const isPage = ({ path }) => !isTest(path) && !isFromElsewhere(path) && !isRecord(path) && !FORM.test(path);

// The Markdown files that people read on GitHub and somebody keeps up to date.
export const pagesOf = (files) => files.filter(isPage).filter((file) => !isForWebsite(file));
