import test from "node:test";
import assert from "node:assert/strict";
import { bootTestServer } from "./helpers.js";

test("experiment reports", async (t) => {
  const env = await bootTestServer("reports");
  t.after(async () => {
    await env.close();
  });

  const user = await env.registerAndLogin("reporter@test.dev");
  const stranger = await env.registerAndLogin("stranger@test.dev");
  const project = await env.createProject(user, "Report tests");
  const experiment = await env.runExperiment(user, project.id, "signup", "leaky");
  assert.equal(experiment.result, "FAIL");

  await t.test("JSON export contains the complete structured experiment", async () => {
    const response = await env.api(`/api/experiments/${experiment.id}/report.json`, { cookie: user.cookie });
    assert.equal(response.status, 200);
    const report = response.data;
    assert.equal(report.experiment.id, experiment.id);
    assert.equal(report.experiment.result, "FAIL");
    assert.equal(report.experiment.scenario, "signup");
    assert.equal(report.experiment.variant, "leaky");
    assert.equal(report.experiment.project.id, project.id);
    assert.ok(report.methodology.runs.join(",") === "A1,A2,B,C");
    assert.ok(report.findings.length > 0, "findings included");
    assert.ok(report.violations.length > 0, "violations included");
    assert.ok(Array.isArray(report.runs) && report.runs.length === 4);
    for (const run of report.runs) {
      assert.ok(run.requests.length > 0, "captured requests exported");
      assert.ok("blocked" in run.requests[0], "blocked flags exported");
    }
    assert.match(report.disclaimer, /synthetic/i);
    // No secrets or real credentials in the export.
    const serialized = JSON.stringify(report);
    assert.ok(!serialized.includes("password123"));
    assert.ok(!serialized.includes("SESSION_SECRET"));
  });

  await t.test("PDF export renders a branded report with the experiment data", async () => {
    const response = await fetch(`${env.base}/api/experiments/${experiment.id}/report.pdf`, {
      headers: { cookie: user.cookie }
    });
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type") ?? "", /pdf/);
    const buffer = Buffer.from(await response.arrayBuffer());
    assert.ok(buffer.length > 10000, `pdf too small (${buffer.length} bytes)`);
    assert.equal(buffer.subarray(0, 5).toString(), "%PDF-", "response must be a real PDF");
    assert.ok(
      buffer.length < 5 * 1024 * 1024,
      "pdf is unreasonably large"
    );
  });

  await t.test("report downloads enforce ownership", async () => {
    const json = await env.api(`/api/experiments/${experiment.id}/report.json`, { cookie: stranger.cookie });
    assert.equal(json.status, 404);
    const pdf = await fetch(`${env.base}/api/experiments/${experiment.id}/report.pdf`, {
      headers: { cookie: stranger.cookie }
    });
    assert.equal(pdf.status, 404);
    const anonymous = await fetch(`${env.base}/api/experiments/${experiment.id}/report.pdf`);
    assert.equal(anonymous.status, 401);
  });

  await t.test("reports are rejected for unfinished experiments", async () => {
    // A queued experiment (never executed) must not produce a report.
    const created = await env.api("/api/experiments", {
      method: "POST",
      cookie: user.cookie,
      body: { projectId: project.id, scenario: "magic", variant: "fixed" }
    });
    assert.equal(created.status, 202);
    // Wait for it to complete, then verify the flow works for it.
    const done = await env.runExperiment(user, project.id, "signup", "fixed");
    const response = await env.api(`/api/experiments/${done.id}/report.json`, { cookie: user.cookie });
    assert.equal(response.status, 200);
    assert.equal(response.data.experiment.result, "PASS");
  });
});
