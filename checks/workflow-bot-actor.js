import { expressions, normalize } from "../src/workflow-expression-helpers.js";
import { leavesOutForks } from "../src/workflow-stranger-helpers.js";
import { jobs, triggers, WORKFLOWS } from "../src/workflow.js";

const ACTOR = /(?<![\w.-])github\.(?:triggering_)?actor\s*==\s*'([\w-]+\[bot\])'/gi;
const AUTHOR = /github\.event\.pull_request\.user\.(login|id)/;

function check(file) {
  if (!triggers(file).includes("pull_request_target")) return [];
  return jobs(file)
    .flatMap(({ job, path }) => expressions(file, job, path))
    .filter(({ path, text }) => path.at(-1) === "if" && !AUTHOR.test(normalize(text)))
    .filter(({ text }) => !leavesOutForks(text))
    .flatMap(({ text, line }) => [...text.matchAll(ACTOR)].map((match) => ({ bot: match[1], line })))
    .map(({ bot, line }) => ({
      file: file.path,
      line,
      message: `This is true when ${bot} did the last action in the pull request, even if someone else wrote it.`,
      fix: `Check the author: github.event.pull_request.user.login == '${bot}'.`,
    }));
}

export default {
  id: "workflow-bot-actor",
  title: "Condition that trusts the last actor instead of the author",
  severity: "warning",
  files: WORKFLOWS,
  run: ({ files }) => files.flatMap(check),
};
