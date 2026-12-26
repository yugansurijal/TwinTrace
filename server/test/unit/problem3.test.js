import test from "node:test";
import assert from "node:assert/strict";
import { createCaptureSink } from "../../src/engine/capture.js";
import { evaluateRuns } from "../../src/engine/compare.js";
import { getScenario } from "../../src/engine/scenarios.js";
import { instrumentedServerFetch, handleServerSignup } from "../../src/fixtures/serverFlow.js";

test("instrumentedServerFetch blocks real outside requests and labels .test requests as Server flow", async () => {
  const sink = createCaptureSink();

  const outside = await instrumentedServerFetch("https://example.com/leak", { body: "{}" }, { sink });
  assert.equal(outside.blocked, true);
  assert.equal(outside.record.blocked, true);
  assert.equal(outside.record.outcome, "blocked");
  assert.equal(outside.record.flowType, "Server flow");

  const local = await instrumentedServerFetch("http://analytics.test/collect", { body: "{}" }, { sink });
  assert.equal(local.blocked, false);
  assert.equal(local.record.fulfilledLocally, true);
  assert.equal(local.record.flowType, "Server flow");
});

test("handleServerSignup records Server flow and compare.js classifies leaky=FAIL and fixed=PASS", async () => {
  const scenario = getScenario("signup");

  async function runVariant(variant) {
    const runs = {};
    for (const plan of scenario.runPlan) {
      const sink = createCaptureSink();
      await handleServerSignup({
        email: plan.inputs.email,
        phone: plan.inputs.phone,
        variant,
        sink
      });
      runs[plan.label] = { label: plan.label, inputs: plan.inputs, status: "captured", requests: sink.records };
    }
    return evaluateRuns({ scenario, runs, fixtureOrigin: "http://localhost:4000" });
  }

  const leakyResult = await runVariant("leaky");
  assert.equal(leakyResult.status, "FAIL");
  const serverViolation = leakyResult.violations.find((v) => v.destination === "analytics.test");
  assert.ok(serverViolation);
  assert.equal(serverViolation.flowType, "Server flow");

  const fixedResult = await runVariant("fixed");
  assert.equal(fixedResult.status, "PASS");
  assert.ok(fixedResult.findings.every((f) => f.flowType === "Server flow"));
});
