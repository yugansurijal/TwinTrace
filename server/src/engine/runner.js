import { chromium } from "playwright";
import { installNetworkControl, createCaptureSink } from "./capture.js";
import { getScenario, isScenarioSupported } from "./scenarios.js";
import { evaluateRuns } from "./compare.js";
import { setActiveServerFlowSink } from "../fixtures/serverFlow.js";
import { now } from "../lib/util.js";

/**
 * Four-run experiment orchestrator.
 *
 * Every run executes in a fresh browser context against a controlled fixture
 * served by this server on loopback. Runs are isolated: their network access
 * is fully controlled (see capture.js), service workers are disabled,
 * WebSockets are closed, and contexts are always closed in a finally block.
 * Experiments are serialized by the queue so concurrent runs cannot interfere.
 */

const LAUNCH_ARGS = [
  "--no-sandbox",
  "--disable-dev-shm-usage",
  "--disable-background-networking",
  "--disable-default-apps",
  "--disable-extensions",
  "--disable-sync",
  "--disable-translate",
  "--no-first-run",
  "--no-default-browser-check",
  "--mute-audio"
];

function withTimeout(promise, ms, message) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

async function newPageWithControl(browser, { fixtureOrigin, scenario, variant, plan, mailboxId, config, sink, onDelivery }) {
  const context = await browser.newContext({
    serviceWorkers: "block",
    viewport: { width: 1280, height: 800 }
  });
  await installNetworkControl(context, { fixtureOrigin, sink, onDelivery });
  const page = await context.newPage();

  if (scenario.id === "passkey") {
    await enableVirtualAuthenticator(context, page);
  }

  const url = new URL(fixtureUrlFor(scenario, variant), fixtureOrigin);
  url.searchParams.set("variant", variant);
  if (mailboxId) url.searchParams.set("mailbox", mailboxId);
  // Scenario-specific extra parameters (e.g. the OAuth/SSO consent scope for
  // run C) are passed to the fixture page so the flow itself stays unchanged.
  if (plan.inputs && typeof plan.inputs.scope === "string") {
    url.searchParams.set("scope", plan.inputs.scope);
  }

  return { context, page, startUrl: url.toString() };
}

function fixtureUrlFor(scenario, variant) {
  switch (scenario.id) {
    case "signup":
      return "/fixture/signup";
    case "password":
      return "/fixture/password";
    case "oauth":
      return "/fixture/oauth";
    case "magic":
      return "/fixture/magic";
    case "otp-email":
      return "/fixture/otp-email";
    case "otp-sms":
      return "/fixture/otp-sms";
    case "passkey":
      return "/fixture/passkey";
    case "sso":
      return "/fixture/sso";
    default:
      throw new Error(`Scenario ${scenario.id} has no fixture page.`);
  }
}

async function enableVirtualAuthenticator(context, page) {
  const cdp = await context.newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  await cdp.send("WebAuthn.addVirtualAuthenticator", {
    options: {
      protocol: "ctap2",
      transport: "internal",
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true
    }
  });
  return cdp;
}

/* --------------------------------------------------------------------------
 * Scenario drivers: automate the controlled fixture pages. The fixture pages
 * own their network behavior (including the variant beacons); the engine only
 * observes and waits for visible completion markers.
 * ------------------------------------------------------------------------ */

async function waitForMarker(page, text, timeout) {
  await page.getByText(text, { exact: false }).first().waitFor({ timeout });
}

const RUNNERS = {
  async signup(page, { inputs, timeout }) {
    await page.getByLabel("Email address").fill(inputs.email);
    await page.getByLabel("Email address").blur();
    await page.getByLabel("Phone number").fill(inputs.phone);
    await page.getByRole("button", { name: "Submit signup" }).click();
    await waitForMarker(page, "Signup requests sent to the demo destinations.", timeout);
  },

  async password(page, { inputs, timeout }) {
    await page.getByLabel("Email address").fill(inputs.email);
    await page.getByLabel("Email address").blur();
    await page.getByLabel("Password").fill(inputs.password);
    await page.getByRole("button", { name: "Create account" }).click();
    await waitForMarker(page, "Account created", timeout);
  },

  async oauth(page, { inputs, timeout }) {
    await page.getByRole("button", { name: "Continue with Google (simulated)" }).click();
    await page.waitForURL(/accounts\.oauth-sim\.test/, { timeout });
    // Simulated consent screen: choose the synthetic identity, then approve.
    await page.getByRole("button", { name: inputs.identity.email }).click();
    await page.getByRole("button", { name: "Allow" }).click();
    await waitForMarker(page, "Signed in as", timeout);
    await waitForMarker(page, inputs.identity.email, timeout);
  },

  async magic(page, { inputs, timeout, mailboxId, context, fixtureOrigin }) {
    await page.getByLabel("Email address").fill(inputs.email);
    await page.getByRole("button", { name: "Send magic link" }).click();
    await waitForMarker(page, "Magic link sent", timeout);

    const inbox = await context.newPage();
    await inbox.goto(new URL(`/fixture/inbox?mailbox=${encodeURIComponent(mailboxId)}`, fixtureOrigin).toString(), {
      waitUntil: "domcontentloaded"
    });
    await inbox.getByRole("link", { name: "Open magic link" }).first().waitFor({ timeout });
    await inbox.getByRole("link", { name: "Open magic link" }).first().click();
    await waitForMarker(inbox, "Signed in with magic link", timeout);
    await waitForMarker(inbox, inputs.email, timeout);
    await inbox.close();
  },

  async "otp-email"(page, { inputs, timeout, mailboxId, context, fixtureOrigin }) {
    await page.getByLabel("Email address").fill(inputs.email);
    await page.getByRole("button", { name: "Request code" }).click();
    await waitForMarker(page, "Code sent", timeout);

    const inbox = await context.newPage();
    await inbox.goto(new URL(`/fixture/inbox?mailbox=${encodeURIComponent(mailboxId)}`, fixtureOrigin).toString(), {
      waitUntil: "domcontentloaded"
    });
    await inbox.locator(".otp-code").first().waitFor({ timeout });
    const code = (await inbox.locator(".otp-code").first().textContent()).trim();

    await page.getByLabel("One-time code").fill(code);
    await page.getByRole("button", { name: "Verify code" }).click();
    await waitForMarker(page, "Signed in with email code", timeout);
    await inbox.close();
  },

  async "otp-sms"(page, { inputs, timeout, mailboxId, context, fixtureOrigin }) {
    await page.getByLabel("Phone number").fill(inputs.phone);
    await page.getByRole("button", { name: "Request code" }).click();
    await waitForMarker(page, "Code sent", timeout);

    const inbox = await context.newPage();
    await inbox.goto(new URL(`/fixture/inbox?mailbox=${encodeURIComponent(mailboxId)}`, fixtureOrigin).toString(), {
      waitUntil: "domcontentloaded"
    });
    await inbox.locator(".otp-code").first().waitFor({ timeout });
    const code = (await inbox.locator(".otp-code").first().textContent()).trim();

    await page.getByLabel("One-time code").fill(code);
    await page.getByRole("button", { name: "Verify code" }).click();
    await waitForMarker(page, "Verified phone", timeout);
    await inbox.close();
  },

  async passkey(page, { inputs, timeout }) {
    await page.getByLabel("Username").fill(inputs.username);
    await page.getByRole("button", { name: "Register passkey" }).click();
    await waitForMarker(page, "Passkey registered", timeout);
    await page.getByRole("button", { name: "Sign in with passkey" }).click();
    await waitForMarker(page, "Signed in with passkey", timeout);
  },

  async sso(page, { inputs, timeout }) {
    await page.getByRole("button", { name: "Sign in with Company SSO" }).click();
    await page.waitForURL(/sso\.corpsim\.test/, { timeout });
    await page.getByLabel("Employee ID").fill(inputs.employee.employeeId);
    await page.getByLabel("Password").fill(inputs.employee.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await waitForMarker(page, "Signed in via company SSO", timeout);
    await waitForMarker(page, inputs.employee.employeeId, timeout);
  }
};

async function executeRun(browser, { scenario, variant, plan, fixtureOrigin, config, mailboxId, experimentId }) {
  const sink = createCaptureSink();
  const deliveries = [];
  const startedAt = now();

  const { context, page, startUrl } = await newPageWithControl(browser, {
    fixtureOrigin,
    scenario,
    variant,
    plan,
    mailboxId,
    config,
    sink,
    onDelivery: (delivery) => {
      deliveries.push({ ...delivery, run: plan.label, ts: now() });
      // The mock provider records the synthetic delivery event through the
      // fixture's test-only inbox API so the inbox page can surface it.
      fetch(new URL("/fixture/__inbox/deliver", fixtureOrigin), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(delivery.payload ?? {})
      }).catch(() => {});
    }
  });

  let rateLimited = false;
  page.on("response", (response) => {
    if (response.status() === 429) {
      rateLimited = true;
      sink.push({
        url: response.url(),
        destination: (() => {
          try {
            return new URL(response.url()).hostname;
          } catch {
            return "unknown";
          }
        })(),
        path: (() => {
          try {
            return new URL(response.url()).pathname;
          } catch {
            return "/";
          }
        })(),
        query: {},
        method: response.request().method(),
        resourceType: response.request().resourceType(),
        headers: {},
        body: null,
        status: 429,
        rateLimited: true,
        blocked: false,
        fulfilledLocally: false,
        outcome: "rate_limited",
        ts: Date.now()
      });
    }
  });

  setActiveServerFlowSink(sink);
  try {
    await withTimeout(
      (async () => {
        await page.goto(startUrl, { waitUntil: "domcontentloaded" });
        await RUNNERS[scenario.id](page, {
          inputs: plan.inputs,
          timeout: config.stepTimeoutMs,
          mailboxId,
          context,
          fixtureOrigin
        });
      })(),
      config.runTimeoutMs,
      `Run ${plan.label} exceeded ${config.runTimeoutMs}ms and was aborted.`
    );

    if (rateLimited) {
      return {
        runId: `${experimentId}-${plan.label}`,
        label: plan.label,
        inputs: plan.inputs,
        startUrl,
        status: "rate_limited",
        error: "HTTP 429 rate limit received; stopping experiment.",
        startedAt,
        finishedAt: now(),
        requests: sink.records,
        deliveries
      };
    }

    return {
      runId: `${experimentId}-${plan.label}`,
      label: plan.label,
      inputs: plan.inputs,
      startUrl,
      status: "captured",
      startedAt,
      finishedAt: now(),
      requests: sink.records,
      deliveries
    };
  } catch (error) {
    return {
      runId: `${experimentId}-${plan.label}`,
      label: plan.label,
      inputs: plan.inputs,
      startUrl,
      status: "error",
      error: error instanceof Error ? error.message : "Unknown run error",
      startedAt,
      finishedAt: now(),
      requests: sink.records,
      deliveries
    };
  } finally {
    setActiveServerFlowSink(null);
    await context.close().catch(() => {});
  }
}

export async function runExperiment({ config, scenarioId, variant, experimentId, fixtureOrigin, onProgress }) {
  const scenario = getScenario(scenarioId);
  const startedAt = now();

  if (!scenario || !isScenarioSupported(scenarioId)) {
    return {
      status: "CANNOT DECIDE",
      scenarioStatus: "NOT SUPPORTED",
      reason: `Scenario ${scenarioId} is not supported in this deployment.`,
      runs: [],
      startedAt,
      finishedAt: now()
    };
  }

  let browser;
  const runs = {};
  const orderedRuns = [];

  setActiveServerFlowSink(sink);
  try {
    browser = await chromium.launch({ headless: true, args: LAUNCH_ARGS });
    const mailboxId = `${experimentId}`.replace(/[^a-z0-9-]/gi, "").slice(0, 40);

    for (let index = 0; index < scenario.runPlan.length; index += 1) {
      const plan = scenario.runPlan[index];
      onProgress?.({
        currentRun: plan.label,
        completedRuns: index,
        totalRuns: scenario.runPlan.length,
        status: "running"
      });

      const run = await executeRun(browser, {
        scenario,
        variant,
        plan,
        fixtureOrigin,
        config,
        mailboxId,
        experimentId
      });
      orderedRuns.push(run);
      runs[plan.label] = run;

      if (run.status !== "captured") {
        // Stop: later runs would compare against a broken baseline.
        onProgress?.({
          currentRun: plan.label,
          completedRuns: index + 1,
          totalRuns: scenario.runPlan.length,
          status: "error"
        });
        break;
      }
    }
  } catch (error) {
    return {
      status: "CANNOT DECIDE",
      scenarioStatus: "CANNOT DECIDE",
      reason: `Browser execution failed: ${error instanceof Error ? error.message : "unknown error"}`,
      runs: orderedRuns,
      startedAt,
      finishedAt: now()
    };
  } finally {
    if (browser) await browser.close().catch(() => {});
  }

  const evaluation = evaluateRuns({ scenario, runs, fixtureOrigin });
  return {
    status: evaluation.status,
    scenarioStatus: "SUPPORTED",
    reason: evaluation.reason,
    summary: evaluation.summary,
    evaluation,
    runs: orderedRuns,
    startedAt,
    finishedAt: now()
  };
}

export { evaluateRuns };
