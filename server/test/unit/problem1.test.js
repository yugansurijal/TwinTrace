import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { createFixtureRouter } from "../../src/fixtures/app.js";
import { SCENARIOS } from "../../src/engine/scenarios.js";

test("A1 and A2 use identical inputs in every scenario", () => {
  for (const scenario of SCENARIOS) {
    const a1 = scenario.runPlan.find((r) => r.label === "A1");
    const a2 = scenario.runPlan.find((r) => r.label === "A2");
    assert.ok(a1, `${scenario.id} missing A1`);
    assert.ok(a2, `${scenario.id} missing A2`);
    assert.deepEqual(a1.inputs, a2.inputs, `${scenario.id} A1 and A2 inputs must be identical`);
  }
});

test("built-in signup fixture answers with fake success and stores no account across repeated emails", async () => {
  const app = express();
  app.use(express.json());
  const { router } = createFixtureRouter({ config: { idpSigningSecret: "test-secret" } });
  app.use("/fixture", router);

  const server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  try {
    const { port } = server.address();
    const url = `http://127.0.0.1:${port}/fixture/api/password/signup`;
    for (let i = 0; i < 3; i += 1) {
      const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "alex@example.test", password: "correct-horse-9" })
      });
      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.ok, true);
      assert.equal(body.stateless, true);
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
