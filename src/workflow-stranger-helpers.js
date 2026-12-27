// Helpers to know which steps never run for the pull requests of strangers.
import { jobs } from "./workflow.js";

const AUTHOR = String.raw`github\.event\.pull_request\.user\.login`;
// Such as 'dependabot[bot]'. People cannot have brackets in their name.
const BOT = String.raw`'[\w-]+\[bot\]'`;

// Only people who can write in a repository have a branch in it. The others need a fork.
const HEAD = String.raw`github\.event\.pull_request\.head\.repo\.full_name`;
const BASE = String.raw`github\.event\.pull_request\.base\.repo\.full_name`;
// Such as 'owner/name'.
const NAME = String.raw`'[\w.-]+/[\w.-]+'`;
const HERE = String.raw`(?:github\.repository(?!\w)|${BASE}|${NAME})`;

const equal = (a, b) => new RegExp(`${a}\\s*==\\s*${b}|${b}\\s*==\\s*${a}`, "i");
const IS_BOT = equal(AUTHOR, BOT);
const IS_FROM_HERE = equal(HEAD, HERE);

// With these, the condition can also be true for somebody else.
const HAS_OTHER_CASES = /\|\||!\s*\(/;
// Outside of the only ${{ }} there is more text, so the condition is always true.
const IS_TEXT = /\S\s*\$\{\{|\}\}\s*\S/;

const needs = (condition, part) =>
  typeof condition === "string" &&
  part.test(condition) &&
  !HAS_OTHER_CASES.test(condition) &&
  !IS_TEXT.test(condition);

export const leavesOutForks = (condition) => needs(condition, IS_FROM_HERE);

const leavesOutStrangers = (condition) => needs(condition, IS_BOT) || leavesOutForks(condition);

// With these, a job also runs when the ones it needs were skipped.
const RUNS_ANYWAY = /\b(?:always|failure|cancelled)\s*\(/i;

// A job is skipped when one that it needs is, so the condition of that one counts too.
function isJobWithoutStrangers(file, job, seen = new Set()) {
  if (leavesOutStrangers(job.if)) return true;
  if (seen.has(job) || RUNS_ANYWAY.test(job.if)) return false;
  seen.add(job);
  const needed = [job.needs].flat().map((need) => String(need).toLowerCase());
  return jobs(file).some(
    (other) => needed.includes(other.id.toLowerCase()) && isJobWithoutStrangers(file, other.job, seen),
  );
}

export const isStepWithoutStrangers = (file, { job }, { step }) =>
  leavesOutStrangers(step.if) || isJobWithoutStrangers(file, job);
