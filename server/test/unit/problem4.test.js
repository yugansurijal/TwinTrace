import test from "node:test";
import assert from "node:assert/strict";
import { evaluateRuns } from "../../src/engine/compare.js";
import { getScenario } from "../../src/engine/scenarios.js";
import { createExperimentQueue } from "../../src/engine/queue.js";

test("HTTP 429 or blocked run stops and returns CANNOT DECIDE", () => {
  const scenario = getScenario("signup");
  const baseRuns = {};
  for (const plan of scenario.runPlan) {
    baseRuns[plan.label] = {
      label: plan.label,
      inputs: plan.inputs,
      status: "captured",
      requests: [
        {
          destination: "mail.test",
          path: "/send",
          method: "POST",
          body: JSON.stringify({ email: plan.inputs.email }),
          status: plan.label === "B" ? 429 : 200
        },
        {
          destination: "sms.test",
          path: "/send",
          method: "POST",
          body: JSON.stringify({ phone: plan.inputs.phone }),
          status: 200
        }
      ]
    };
  }

  const rateLimitedResult = evaluateRuns({
    scenario,
    runs: baseRuns,
    fixtureOrigin: "http://localhost:4000"
  });
  assert.equal(rateLimitedResult.status, "CANNOT DECIDE");
  assert.match(rateLimitedResult.reason, /429/);

  const stoppedRuns = {
    A1: { label: "A1", inputs: scenario.runPlan[0].inputs, status: "blocked", error: "Blocked by target", requests: [] }
  };
  const blockedResult = evaluateRuns({
    scenario,
    runs: stoppedRuns,
    fixtureOrigin: "http://localhost:4000"
  });
  assert.equal(blockedResult.status, "CANNOT DECIDE");
});

test("experiment queue runs experiments strictly one at a time", async () => {
  const queue = createExperimentQueue();
  let concurrent = 0;
  let maxConcurrent = 0;

  const task = async () => {
    concurrent += 1;
    maxConcurrent = Math.max(maxConcurrent, concurrent);
    await new Promise((r) => setTimeout(r, 15));
    concurrent -= 1;
    return true;
  };

  await Promise.all([queue.enqueue(task), queue.enqueue(task), queue.enqueue(task)]);
  assert.equal(maxConcurrent, 1);
});
