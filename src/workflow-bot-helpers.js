// Helpers to know which steps only run for the pull requests of a bot, such as Dependabot.
import { jobs } from "./workflow.js";

const AUTHOR = String.raw`github\.event\.pull_request\.user\.login`;
// Such as 'dependabot[bot]'. People cannot have brackets in their name.
const BOT = String.raw`'[\w-]+\[bot\]'`;
const IS_BOT = new RegExp(`${AUTHOR}\\s*==\\s*${BOT}|${BOT}\\s*==\\s*${AUTHOR}`, "i");

// With these, the condition can also be true for somebody else.
const HAS_OTHER_CASES = /\|\||!\s*\(/;
// Outside of the only ${{ }} there is more text, so the condition is always true.
const IS_TEXT = /\S\s*\$\{\{|\}\}\s*\S/;

const isOnlyForBots = (condition) =>
  typeof condition === "string" &&
  IS_BOT.test(condition) &&
  !HAS_OTHER_CASES.test(condition) &&
  !IS_TEXT.test(condition);

// With these, a job also runs when the ones it needs were skipped.
const RUNS_ANYWAY = /\b(?:always|failure|cancelled)\s*\(/i;

// A job is skipped when one that it needs is, so the condition of that one counts too.
function isJobForBots(file, job, seen = new Set()) {
  if (isOnlyForBots(job.if)) return true;
  if (seen.has(job) || RUNS_ANYWAY.test(job.if)) return false;
  seen.add(job);
  const needs = [job.needs].flat().map((need) => String(need).toLowerCase());
  return jobs(file).some((other) => needs.includes(other.id.toLowerCase()) && isJobForBots(file, other.job, seen));
}

export const isStepForBots = (file, { job }, { step }) => isOnlyForBots(step.if) || isJobForBots(file, job);
