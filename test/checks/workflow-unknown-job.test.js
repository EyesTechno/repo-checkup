import assert from "node:assert/strict";
import test from "node:test";
import check from "../../checks/workflow-unknown-job.js";
import { findings } from "../context.js";

const found = (...text) => findings(check, { ".github/workflows/a.yml": ["on: push", "jobs:", ...text].join("\n") });
const at = (...text) => found(...text).map(({ line }) => line);

test("jobs that do not exist", () => {
  assert.deepEqual(at("  a:", "    needs: build", "  b:", "    needs:", "      - a", "      - test"), [4, 8]);
  const [finding] = found("  a:", "    name: Build", "  b:", "    needs: Build");
  assert.match(finding.message, /"Build"/);
  assert.match(finding.fix, /: a, b\.$/);
});

test("cycles, once each", () => {
  assert.deepEqual(at("  a:", "    needs: a"), [4]);
  const text = ["  a:", "    needs: c", "  b:", "    needs: a", "  c:", "    needs: [b]", "  d:", "    needs: a"];
  assert.deepEqual(at(...text), [4]);
  assert.match(found(...text)[0].message, /: a needs c needs b needs a\.$/);
});

test("jobs that exist", () => {
  const first = ["  a:", "    name: A", "  b:", "    needs: A"];
  const text = [...first, "  c:", "    needs: [a, b]", "  d:", "    needs: [a, c]"];
  assert.deepEqual(at(...text), []);
  assert.deepEqual(at("  a:", "    needs: []", "  b:", "    needs:", "  c:", "    needs: { a: 1 }"), []);
});
