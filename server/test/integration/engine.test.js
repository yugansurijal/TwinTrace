import test from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { bootTestServer } from "./helpers.js";
import { installNetworkControl, createCaptureSink } from "../../src/engine/capture.js";
import { evaluateRuns } from "../../src/engine/compare.js";
import { runExperiment } from "../../src/engine/runner.js";

test("differential experiment engine", async (t) => {
  const env = await bootTestServer("engine");
  t.after(async () => {
    await env.close();
  });

  const user = await env.registerAndLogin("engineer@test.dev");
  const project = await env.createProject(user, "Engine tests");

  await t.test("leaky signup variant fails with an email-dependent analytics violation", async () => {
    const experiment = await env.runExperiment(user, project.id, "signup", "leaky");
    assert.equal(experiment.status, "completed");
    assert.equal(experiment.result, "FAIL");
    const violation = experiment.violations.find((item) => item.destination === "analytics.test");
    assert.ok(violation, "expected analytics.test violation");
    assert.equal(violation.influence, "EMAIL");
    assert.equal(violation.kind, "suspected_representation_match");
    assert.ok(experiment.runs.length === 4);
    for (const run of experiment.runs) {
      assert.equal(run.status, "captured");
      assert.ok(run.requests.length > 0);
    }
  });

  await t.test("fixed signup variant passes with no unapproved dependency", async () => {
    const experiment = await env.runExperiment(user, project.id, "signup", "fixed");
    assert.equal(experiment.status, "completed");
    assert.equal(experiment.result, "PASS");
    assert.deepEqual(experiment.violations, []);
    const destinations = experiment.destinations.map((dest) => dest.destination);
    assert.ok(!destinations.includes("analytics.test"), "fixed variant must not beacon");
    assert.ok(destinations.includes("mail.test"));
  });

  await t.test("noisy signup variant is honestly inconclusive", async () => {
    const experiment = await env.runExperiment(user, project.id, "signup", "noisy");
    assert.equal(experiment.result, "CANNOT DECIDE");
    assert.match(experiment.reason, /baseline/i);
    const ads = experiment.destinations.find((dest) => dest.destination === "ads.test");
    assert.ok(ads, "noisy variant should have sent the random beacon");
    const noisyValues = new Set();
    for (const run of experiment.runs) {
      for (const request of run.requests) {
        if (request.destination === "ads.test") {
          try {
            noisyValues.add(JSON.parse(request.body).value);
          } catch {
            noisyValues.add(request.body);
          }
        }
      }
    }
    assert.ok(noisyValues.size >= 2, "random values must differ between runs (genuine randomness)");
  });

  await t.test("expected demo verdicts are computed, not hardcoded", async () => {
    const experiment = await env.runExperiment(user, project.id, "signup", "leaky");
    const summary = experiment.summary ?? "";
    assert.match(summary, /unapproved input-dependent flow/i);
    const finding = experiment.findings.find((item) => item.destination === "analytics.test");
    assert.ok(finding.evidence.baselineValue, "finding carries baseline evidence");
    assert.ok(finding.evidence.comparisonValue, "finding carries comparison evidence");
  });

  await t.test("unexpected external destinations are blocked and recorded", async () => {
    const sink = createCaptureSink();
    const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
    try {
      const context = await browser.newContext({ serviceWorkers: "block" });
      await installNetworkControl(context, { fixtureOrigin: env.config.fixtureOrigin, sink });
      const page = await context.newPage();
      await page.goto(`${env.config.fixtureOrigin}/fixture/health`, { waitUntil: "domcontentloaded" });
      const outcome = await page.evaluate(async () => {
        try {
          const response = await fetch("https://example.com/nowhere", { mode: "cors" });
          return `reachable:${response.status}`;
        } catch {
          return "blocked";
        }
      });
      assert.equal(outcome, "blocked", "external requests must be aborted by the network control");
      const blocked = sink.records.filter((record) => record.blocked);
      assert.ok(blocked.some((record) => record.destination === "example.com"));
      // The fixture origin itself is untouched.
      assert.ok(sink.records.some((record) => record.outcome === "continued"));
      await context.close();
    } finally {
      await browser.close();
    }
  });

  await t.test("failed and zero-request runs can never classify as PASS", () => {
    const mk = (requests, status = "captured") => ({
      status,
      requests,
      inputs: { email: "a@example.test", phone: "+15550001" }
    });
    const scenario = {
      id: "signup",
      inputAliases: { email: ["EMAIL"], phone: ["PHONE"] },
      approvedDestinations: { EMAIL: ["mail.test"], PHONE: ["sms.test"] },
      protocolDestinations: ["mail.test", "sms.test"]
    };
    const healthy = [mk([]), mk([]), mk([]), mk([])];
    const zero = evaluateRuns({
      scenario,
      runs: { A1: healthy[0], A2: healthy[1], B: healthy[2], C: { status: "captured", requests: [], inputs: {} } },
      fixtureOrigin: null
    });
    assert.equal(zero.status, "CANNOT DECIDE");
    const failed = evaluateRuns({
      scenario,
      runs: { A1: healthy[0], A2: healthy[1], B: { status: "error", requests: [], error: "boom" }, C: healthy[3] },
      fixtureOrigin: null
    });
    assert.equal(failed.status, "CANNOT DECIDE");
  });

  await t.test("browser failure produces a documented inconclusive experiment", async () => {
    const result = await runExperiment({
      config: { ...env.config, stepTimeoutMs: 500, runTimeoutMs: 1000 },
      scenarioId: "signup",
      variant: "leaky",
      experimentId: "00000000-0000-0000-0000-000000000000",
      fixtureOrigin: "http://localhost:1"
    });
    assert.equal(result.status, "CANNOT DECIDE");
    assert.ok(result.reason.length > 0);
  });

  await t.test("unsupported scenarios are reported as NOT SUPPORTED", async () => {
    const result = await runExperiment({
      config: env.config,
      scenarioId: "does-not-exist",
      variant: "leaky",
      experimentId: "00000000-0000-0000-0000-000000000001",
      fixtureOrigin: env.config.fixtureOrigin
    });
    assert.equal(result.status, "CANNOT DECIDE");
    assert.equal(result.scenarioStatus, "NOT SUPPORTED");
  });

  await t.test("experiments are serialized by the queue", async () => {
    const first = env.runExperiment(user, project.id, "signup", "leaky");
    const second = env.runExperiment(user, project.id, "signup", "fixed");
    const [firstResult, secondResult] = await Promise.all([first, second]);
    assert.equal(firstResult.status, "completed");
    assert.equal(secondResult.status, "completed");
    assert.equal(firstResult.result, "FAIL");
    assert.equal(secondResult.result, "PASS");
  });
});
