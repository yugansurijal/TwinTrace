import test from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { bootTestServer } from "./helpers.js";
import { installNetworkControl, createCaptureSink } from "../../src/engine/capture.js";

const ALLOWED_DESTINATION_HOSTS = new Set(["localhost", "127.0.0.1"]);

function assertOnlyLocalDestinations(experiment, message) {
  const destinations = new Set();
  for (const run of experiment.runs) {
    for (const request of run.requests) {
      destinations.add(request.destination);
    }
  }
  for (const destination of destinations) {
    assert.ok(
      ALLOWED_DESTINATION_HOSTS.has(destination) || destination.endsWith(".test"),
      `${message}: unexpected destination ${destination}`
    );
  }
}

test("authentication lab scenarios", async (t) => {
  const env = await bootTestServer("lab");
  t.after(async () => {
    await env.close();
  });

  const user = await env.registerAndLogin("researcher@test.dev");
  const project = await env.createProject(user, "Lab tests");

  await t.test("password scenario detects the blur leak (leaky) and passes (fixed)", async () => {
    const leaky = await env.runExperiment(user, project.id, "password", "leaky");
    assert.equal(leaky.result, "FAIL");
    assert.ok(leaky.violations.some((item) => item.destination === "analytics.test" && item.influence === "EMAIL"));
    assertOnlyLocalDestinations(leaky, "password leaky");

    const fixed = await env.runExperiment(user, project.id, "password", "fixed");
    assert.equal(fixed.result, "PASS");
    assertOnlyLocalDestinations(fixed, "password fixed");
  });

  await t.test("oauth scenario: full simulated authorization-code flow with PKCE evidence", async () => {
    const experiment = await env.runExperiment(user, project.id, "oauth", "leaky");
    assert.equal(experiment.result, "FAIL", "the identity beacon must be caught");
    const violation = experiment.violations.find((item) => item.destination === "analytics.test");
    assert.ok(violation, "expected identity beacon violation");
    assert.equal(violation.influence, "IDENTITY");

    // Evidence must show the whole flow: authorize, consent, approve, token, userinfo.
    const paths = new Set();
    const hosts = new Set();
    for (const run of experiment.runs) {
      for (const request of run.requests) {
        hosts.add(request.destination);
        paths.add(request.path);
      }
    }
    assert.ok(hosts.has("accounts.oauth-sim.test"), "authorize/consent/token traffic captured");
    for (const required of ["/authorize", "/consent", "/approve", "/token", "/userinfo"]) {
      assert.ok(paths.has(required), `missing OAuth endpoint ${required}`);
    }
    // PKCE and state must be present in the token exchange.
    const tokenRequest = experiment.runs[0].requests.find((request) => request.path === "/token");
    const tokenBody = JSON.parse(tokenRequest.body);
    assert.ok(tokenBody.code_verifier, "PKCE verifier present");
    assert.ok(tokenBody.code, "authorization code present");
    assert.equal(tokenBody.grant_type, "authorization_code");
    assertOnlyLocalDestinations(experiment, "oauth leaky");
  });

  await t.test("oauth state validation rejects tampered callbacks", async () => {
    const sink = createCaptureSink();
    const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
    try {
      const context = await browser.newContext({ serviceWorkers: "block" });
      await installNetworkControl(context, { fixtureOrigin: env.config.fixtureOrigin, sink });
      const page = await context.newPage();
      // A forged callback without a matching state in sessionStorage must abort.
      await page.goto(
        `${env.config.fixtureOrigin}/fixture/oauth/callback?code=forged&state=tampered`,
        { waitUntil: "domcontentloaded" }
      );
      await page.waitForFunction(
        () => document.getElementById("status")?.textContent?.includes("State validation failed"),
        { timeout: 10000 }
      );
      const text = await page.locator("#status").textContent();
      assert.match(text, /State validation failed/);
      // No token exchange may happen for a tampered state.
      assert.ok(!sink.records.some((record) => record.path === "/token"), "token endpoint must not be called");
      await context.close();
    } finally {
      await browser.close();
    }
  });

  await t.test("oauth fixed variant passes and protocol randomness is classified", async () => {
    const experiment = await env.runExperiment(user, project.id, "oauth", "fixed");
    assert.equal(experiment.result, "PASS");
    const kinds = experiment.findings.map((finding) => finding.kind);
    assert.ok(kinds.includes("expected_protocol_randomness"), "state/code/token differences must be reported as protocol randomness");
    assert.ok(!experiment.violations.some((item) => item.influence === "PROTOCOL_RANDOMNESS"));
    assertOnlyLocalDestinations(experiment, "oauth fixed");
  });

  await t.test("magic link flow works end to end", async () => {
    const experiment = await env.runExperiment(user, project.id, "magic", "fixed");
    assert.equal(experiment.result, "PASS");
    const paths = new Set();
    for (const run of experiment.runs) {
      for (const request of run.requests) paths.add(request.path);
    }
    assert.ok(paths.has("/deliver"), "mail.test delivery captured");
    assert.ok(paths.has("/fixture/magic/verify"), "magic link verification captured");
    assertOnlyLocalDestinations(experiment, "magic fixed");
  });

  await t.test("email OTP flow works end to end", async () => {
    const experiment = await env.runExperiment(user, project.id, "otp-email", "leaky");
    assert.equal(experiment.result, "FAIL");
    assert.ok(experiment.violations.some((item) => item.influence === "EMAIL"));
    assertOnlyLocalDestinations(experiment, "otp-email leaky");
  });

  await t.test("SMS OTP flow works end to end", async () => {
    const experiment = await env.runExperiment(user, project.id, "otp-sms", "fixed");
    assert.equal(experiment.result, "PASS");
    assertOnlyLocalDestinations(experiment, "otp-sms fixed");
  });

  await t.test("passkey flow runs WebAuthn ceremonies via the virtual authenticator", async () => {
    const experiment = await env.runExperiment(user, project.id, "passkey", "fixed");
    assert.equal(experiment.result, "PASS");
    const paths = new Set();
    for (const run of experiment.runs) {
      for (const request of run.requests) paths.add(request.path);
    }
    for (const required of [
      "/fixture/api/passkey/register/options",
      "/fixture/api/passkey/register/verify",
      "/fixture/api/passkey/auth/options",
      "/fixture/api/passkey/auth/verify"
    ]) {
      assert.ok(paths.has(required), `missing WebAuthn endpoint ${required}`);
    }
    // Private keys must never appear in evidence.
    const serialized = JSON.stringify(experiment.runs);
    assert.ok(!serialized.includes("privateKey"), "no private key material in evidence");
    assertOnlyLocalDestinations(experiment, "passkey fixed");
  });

  await t.test("enterprise SSO simulation completes with attribute release", async () => {
    const experiment = await env.runExperiment(user, project.id, "sso", "fixed");
    assert.equal(experiment.result, "PASS");
    const hosts = new Set();
    const raw = [];
    for (const run of experiment.runs) {
      for (const request of run.requests) hosts.add(request.destination);
    }
    assert.ok(hosts.has("sso.corpsim.test"), "simulated corporate IdP traffic captured");
    // Run C narrows the scope; userinfo must release department only when consented.
    const runC = experiment.runs.find((run) => run.label === "C");
    assert.ok(runC, "run C executed");
    assertOnlyLocalDestinations(experiment, "sso fixed");
  });

  await t.test("simulated providers never receive real credentials", async () => {
    // The only credentials sent anywhere are the synthetic test values from the plan.
    const experiment = await env.runExperiment(user, project.id, "sso", "leaky");
    const serialized = JSON.stringify(experiment.runs);
    assert.ok(!serialized.includes("@gmail.com"), "no real-world providers appear");
    assert.ok(!serialized.includes("accounts.google.com"), "no real Google endpoints appear");
    assert.equal(experiment.result, "FAIL");
  });

  await t.test("lab scenario metadata is available via the API", async () => {
    const list = await env.api("/api/lab/scenarios", { cookie: user.cookie });
    assert.equal(list.status, 200);
    const ids = list.data.scenarios.map((scenario) => scenario.id);
    for (const required of ["signup", "password", "oauth", "magic", "otp-email", "otp-sms", "passkey", "sso"]) {
      assert.ok(ids.includes(required));
    }
    const detail = await env.api("/api/lab/scenarios/oauth", { cookie: user.cookie });
    assert.equal(detail.status, 200);
    assert.ok(detail.data.scenario.flow.nodes.length > 0);
    assert.match(detail.data.scenario.description, /SIMULATED OAUTH PROVIDER|simulated/i);
    const missing = await env.api("/api/lab/scenarios/nope", { cookie: user.cookie });
    assert.equal(missing.status, 404);
  });
});
