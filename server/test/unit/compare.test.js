import test from "node:test";
import assert from "node:assert/strict";
import { compareFourRuns } from "../compare.js";

function request(destination, path, body) {
  return {
    destination,
    path,
    method: "POST",
    body: JSON.stringify(body),
    status: 200
  };
}

function run(requests) {
  return { status: "captured", requests };
}

function baseline(overrides = {}) {
  const a = [
    request("mail.test", "/send", { email: "alex@example.test" }),
    request("sms.test", "/send", { phone: "+9779800000000" }),
    request("analytics.test", "/collect", { value: "same-encoded-value" })
  ];
  return {
    A1: run(a),
    A2: run(a.map((item) => ({ ...item }))),
    B: run([
      request("mail.test", "/send", { email: "jane@example.test" }),
      request("sms.test", "/send", { phone: "+9779800000000" }),
      request("analytics.test", "/collect", { value: "changed-encoded-value" })
    ]),
    C: run([
      request("mail.test", "/send", { email: "alex@example.test" }),
      request("sms.test", "/send", { phone: "+9779800000001" }),
      request("analytics.test", "/collect", { value: "same-encoded-value" })
    ]),
    ...overrides
  };
}

test("detects email-dependent data sent to an unapproved destination", () => {
  const result = compareFourRuns(baseline());
  assert.equal(result.status, "FAIL");
  assert.ok(result.violations.some((item) =>
    item.destination === "analytics.test" && item.influence === "EMAIL"
  ));
});

test("does not fail when changed fields only reach approved destinations", () => {
  const runs = baseline();
  for (const name of ["A1", "A2", "B", "C"]) {
    runs[name] = run(runs[name].requests.filter((item) => item.destination !== "analytics.test"));
  }
  const result = compareFourRuns(runs);
  assert.equal(result.status, "PASS");
  assert.equal(result.violations.length, 0);
});

test("returns cannot decide when repeated runs differ", () => {
  const runs = baseline();
  runs.A2 = run([
    ...runs.A2.requests,
    request("ads.test", "/event", { value: "random-one" })
  ]);
  runs.A1 = run([
    ...runs.A1.requests,
    request("ads.test", "/event", { value: "random-two" })
  ]);
  const result = compareFourRuns(runs);
  assert.equal(result.status, "CANNOT DECIDE");
});

test("does not let changed inputs override an inconsistent baseline request field", () => {
  const runs = baseline();
  runs.A2 = run([
    ...runs.A2.requests,
    request("ads.test", "/event", { value: "random-one" })
  ]);
  runs.A1 = run([
    ...runs.A1.requests,
    request("ads.test", "/event", { value: "random-two" })
  ]);

  const result = compareFourRuns(runs);
  assert.equal(result.status, "CANNOT DECIDE");
  assert.equal(result.violations.length, 0);
});

test("only approves email-to-mail and phone-to-sms dependencies", () => {
  const runs = baseline();
  runs.A1 = run([
    request("mail.test", "/send", { email: "alex@example.test" }),
    request("sms.test", "/send", { phone: "+9779800000000" })
  ]);
  runs.A2 = run(runs.A1.requests);
  runs.B = run([
    request("mail.test", "/send", { email: "jane@example.test" }),
    request("sms.test", "/send", { email: "jane@example.test" }),
    request("sms.test", "/send", { phone: "+9779800000000" })
  ]);
  runs.C = run([
    request("mail.test", "/send", { email: "alex@example.test" }),
    request("sms.test", "/send", { phone: "+9779800000001" })
  ]);

  const result = compareFourRuns(runs);
  assert.equal(result.status, "FAIL");
  assert.ok(result.violations.some((finding) =>
    finding.destination === "sms.test" && finding.influence === "EMAIL"
  ));
});

test("distinguishes an explicit null value from a missing field", () => {
  const runs = baseline();
  for (const name of ["A1", "A2", "C"]) {
    const analytics = runs[name].requests.find((item) => item.destination === "analytics.test");
    analytics.body = JSON.stringify({ value: null });
  }

  const result = compareFourRuns(runs);
  assert.equal(result.status, "FAIL");
  assert.ok(result.violations.some((finding) =>
    finding.destination === "analytics.test" && finding.influence === "EMAIL"
  ));
});

test("counts a request missing from a run as a difference", () => {
  const runs = baseline();
  runs.B = run(runs.B.requests.filter((item) => item.destination !== "analytics.test"));
  const result = compareFourRuns(runs);
  assert.equal(result.status, "FAIL");
  assert.ok(result.violations.some((item) => item.destination === "analytics.test"));
});

test("does not pass when a run has zero destination requests", () => {
  const runs = baseline();
  runs.C = run([]);
  const result = compareFourRuns(runs);
  assert.equal(result.status, "CANNOT DECIDE");
});

test("does not pass when a run failed", () => {
  const runs = baseline();
  runs.B = { status: "error", requests: [] };
  const result = compareFourRuns(runs);
  assert.equal(result.status, "CANNOT DECIDE");
});
