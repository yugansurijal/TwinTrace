import test from "node:test";
import assert from "node:assert/strict";
import { compareFourRuns, evaluateRuns, DEMO_KEY, xorBase64 } from "../../src/engine/compare.js";
import { getScenario } from "../../src/engine/scenarios.js";

function request(destination, path, body, extra = {}) {
  return {
    destination,
    path,
    method: "POST",
    body: body === undefined ? JSON.stringify({}) : typeof body === "string" ? body : JSON.stringify(body),
    ...extra
  };
}

function run(requests, inputs) {
  return { status: "captured", requests, inputs };
}

const EMAIL_A = "alex@example.test";
const EMAIL_B = "jane@example.test";
const PHONE_A = "+9779800000000";
const PHONE_B = "+9779800000001";

/** The classic leaky signup shape, with the real XOR+Base64 encoding. */
function leakyRuns(emailBeaconOverride) {
  const beacon = (email) => emailBeaconOverride ?? xorBase64(email, DEMO_KEY);
  return {
    A1: run(
      [
        request("mail.test", "/send", { email: EMAIL_A }),
        request("sms.test", "/send", { phone: PHONE_A }),
        request("analytics.test", "/collect", { value: beacon(EMAIL_A) })
      ],
      { email: EMAIL_A, phone: PHONE_A }
    ),
    A2: run(
      [
        request("mail.test", "/send", { email: EMAIL_A }),
        request("sms.test", "/send", { phone: PHONE_A }),
        request("analytics.test", "/collect", { value: beacon(EMAIL_A) })
      ],
      { email: EMAIL_A, phone: PHONE_A }
    ),
    B: run(
      [
        request("mail.test", "/send", { email: EMAIL_B }),
        request("sms.test", "/send", { phone: PHONE_A }),
        request("analytics.test", "/collect", { value: beacon(EMAIL_B) })
      ],
      { email: EMAIL_B, phone: PHONE_A }
    ),
    C: run(
      [
        request("mail.test", "/send", { email: EMAIL_A }),
        request("sms.test", "/send", { phone: PHONE_B }),
        request("analytics.test", "/collect", { value: beacon(EMAIL_A) })
      ],
      { email: EMAIL_A, phone: PHONE_B }
    )
  };
}

test("detects an email-dependent encoded flow to an unapproved destination", () => {
  const result = compareFourRuns(leakyRuns());
  assert.equal(result.status, "FAIL");
  const violation = result.violations.find((item) => item.destination === "analytics.test");
  assert.ok(violation, "expected an analytics.test violation");
  assert.equal(violation.influence, "EMAIL");
  assert.equal(violation.kind, "suspected_representation_match");
  assert.equal(violation.correlation, "encoded");
});

test("detects a directly embedded email flowing to an unapproved destination", () => {
  const runs = leakyRuns();
  for (const name of ["A1", "A2", "B", "C"]) {
    const request2 = runs[name].requests.find((item) => item.destination === "analytics.test");
    request2.body = JSON.stringify({ value: `lead=${runs[name].inputs.email}` });
  }
  const result = compareFourRuns(runs);
  assert.equal(result.status, "FAIL");
  assert.ok(result.violations.some((item) => item.destination === "analytics.test" && item.influence === "EMAIL"));
});

test("does not fail when changed inputs only reach approved destinations", () => {
  const runs = leakyRuns();
  for (const name of ["A1", "A2", "B", "C"]) {
    runs[name].requests = runs[name].requests.filter((item) => item.destination !== "analytics.test");
  }
  const result = compareFourRuns(runs);
  assert.equal(result.status, "PASS");
  assert.equal(result.violations.length, 0);
});

test("returns CANNOT DECIDE when repeated baseline runs differ unexplained", () => {
  const runs = leakyRuns();
  runs.A1.requests.push(request("ads.test", "/event", { value: "random-one" }));
  runs.A2.requests.push(request("ads.test", "/event", { value: "random-two" }));
  const result = compareFourRuns(runs);
  assert.equal(result.status, "CANNOT DECIDE");
  assert.equal(result.violations.length, 0, "violations must not be claimed from an inconsistent baseline");
  assert.match(result.reason, /baseline/i);
});

test("unexplained variation in a changed run is reported alongside real violations", () => {
  const runs = leakyRuns();
  runs.B.requests.push(request("partner.test", "/sync", { value: "opaque-123" }));
  const result = compareFourRuns(runs);
  // The solid analytics.test violation still decides the verdict...
  assert.equal(result.status, "FAIL");
  // ...but the unexplained difference is reported honestly as unattributed.
  assert.ok(result.findings.some((finding) =>
    finding.destination === "partner.test" && finding.kind === "unexplained_variation"
  ));
});

function unattributedOnlyRuns() {
  // No real violation anywhere: the only oddity is the partner beacon in B.
  const runs = leakyRuns();
  for (const name of ["A1", "A2", "B", "C"]) {
    runs[name].requests = runs[name].requests.filter((item) => item.destination !== "analytics.test");
  }
  runs.B.requests.push(request("partner.test", "/sync", { value: "opaque-123" }));
  return runs;
}

test("unexplained variation without violations is honestly inconclusive", () => {
  const result = compareFourRuns(unattributedOnlyRuns());
  assert.equal(result.status, "CANNOT DECIDE");
  assert.deepEqual(result.violations, []);
});

test("detects email flowing to sms.test as a violation", () => {
  const runs = leakyRuns();
  for (const name of ["A1", "A2", "B", "C"]) {
    runs[name].requests = runs[name].requests.filter((item) => item.destination !== "analytics.test");
  }
  runs.B.requests.push(request("sms.test", "/send", { email: EMAIL_B, phone: PHONE_A }));
  const result = compareFourRuns(runs);
  assert.equal(result.status, "FAIL");
  assert.ok(result.violations.some((item) => item.destination === "sms.test" && item.influence === "EMAIL"));
});

test("distinguishes an explicit null value from a missing field", () => {
  const runs = leakyRuns();
  for (const name of ["A1", "A2", "C"]) {
    const analytics = runs[name].requests.find((item) => item.destination === "analytics.test");
    analytics.body = JSON.stringify({ value: null });
  }
  const result = compareFourRuns(runs);
  assert.equal(result.status, "FAIL");
  assert.ok(result.violations.some((item) => item.destination === "analytics.test"));
});

test("counts a request disappearing in a changed run as a difference", () => {
  const runs = leakyRuns();
  runs.B.requests = runs.B.requests.filter((item) => item.destination !== "analytics.test");
  const result = compareFourRuns(runs);
  assert.equal(result.status, "FAIL");
  assert.ok(result.violations.some((item) => item.destination === "analytics.test"));
});

test("handles nested JSON objects and arrays", () => {
  const runs = leakyRuns();
  for (const name of ["A1", "A2", "B", "C"]) {
    const email = runs[name].inputs.email;
    const analytics = runs[name].requests.find((item) => item.destination === "analytics.test");
    analytics.body = JSON.stringify({
      event: { type: "blur", meta: { tags: ["signup", email] } }
    });
  }
  const result = compareFourRuns(runs);
  assert.equal(result.status, "FAIL");
  const violation = result.violations.find((item) => item.destination === "analytics.test");
  assert.equal(violation.field, "event.meta.tags[1]");
});

test("detects a hex representation of the changed email", () => {
  const runs = leakyRuns();
  for (const name of ["A1", "A2", "B", "C"]) {
    const analytics = runs[name].requests.find((item) => item.destination === "analytics.test");
    analytics.body = JSON.stringify({
      value: Buffer.from(runs[name].inputs.email, "utf8").toString("hex")
    });
  }
  const result = compareFourRuns(runs);
  assert.equal(result.status, "FAIL");
  assert.ok(result.violations.some((item) => item.correlation === "encoded"));
});

test("protocol randomness on trusted destinations does not break the baseline", () => {
  const scenario = getScenario("oauth");
  const identity = { email: "sam.oak@oauth-sim.test", name: "Sam Oak" };
  const mk = (state) => ({
    status: "captured",
    inputs: { identity, scope: "openid email profile" },
    requests: [
      {
        url: `https://accounts.oauth-sim.test/authorize?state=${state}&login_hint=sam.oak@oauth-sim.test`,
        destination: "accounts.oauth-sim.test",
        path: "/authorize",
        method: "GET",
        body: null,
        query: { state, login_hint: "sam.oak@oauth-sim.test" }
      }
    ]
  });
  const result = evaluateRuns({
    scenario,
    runs: {
      A1: mk("stateValue1111111"),
      A2: mk("stateValue2222222"),
      B: mk("stateValue3333333"),
      C: mk("stateValue4444444")
    },
    fixtureOrigin: "http://localhost:4000"
  });
  assert.equal(result.status, "PASS");
  assert.ok(result.findings.some((finding) => finding.kind === "expected_protocol_randomness"));
});

test("zero-request runs are never classified as PASS", () => {
  const runs = leakyRuns();
  runs.C = { status: "captured", requests: [], inputs: runs.C.inputs };
  const result = compareFourRuns(runs);
  assert.equal(result.status, "CANNOT DECIDE");
});

test("failed runs are never classified as PASS", () => {
  const runs = leakyRuns();
  runs.B = { status: "error", requests: [], error: "Run timed out" };
  const result = compareFourRuns(runs);
  assert.equal(result.status, "CANNOT DECIDE");
});

test("missing runs are never classified as PASS", () => {
  const result = compareFourRuns({ A1: leakyRuns().A1 });
  assert.equal(result.status, "CANNOT DECIDE");
});

test("destination breakdown classifies beacons and protocol hosts", () => {
  const runs = leakyRuns();
  const result = compareFourRuns(runs);
  const labels = Object.fromEntries(result.destinations.map((dest) => [dest.destination, dest.label]));
  assert.equal(labels["analytics.test"], "beacon");
  assert.equal(labels["mail.test"], "protocol");
  assert.equal(labels["sms.test"], "protocol");
});

test("stats summarize requests, blocks and findings", () => {
  const result = compareFourRuns(leakyRuns());
  assert.equal(result.stats.totals.findings > 0, true);
  assert.equal(result.stats.totals.violations, 1);
});
