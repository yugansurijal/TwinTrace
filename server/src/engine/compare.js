import { createHash } from "node:crypto";
import { looksRandom, deltaLooksRandom } from "../lib/util.js";

/**
 * Differential comparison engine.
 *
 * Compares the four captured runs (A1, A2, B, C) and classifies every
 * difference into evidence-backed findings:
 *
 *  - observed_dependency        the difference correlates with a changed input
 *  - suspected_representation_match   correlation via encoding (Base64, hex,
 *                               XOR+Base64, SHA-256, URL-encoding) - supplemental
 *                               evidence, not proof of arbitrary encryption
 *  - expected_protocol_randomness     protocol values (state, codes, tokens,
 *                               challenges) that legitimately differ per run
 *  - expected_protocol_behavior attribute release differences on the trusted
 *                               protocol destinations (e.g. narrower consent)
 *  - unexplained_variation      a difference that cannot be attributed
 *
 * Status rules:
 *  PASS          no unapproved dependency observed
 *  FAIL          an input-dependent flow reached an unapproved destination
 *  CANNOT DECIDE baseline inconsistent, run incomplete or evidence insufficient
 *
 * Never classifies a failed or zero-request run as PASS, and never claims an
 * application is universally safe.
 */

export const DEMO_KEY = "twintrace-demo-key";
const MISSING = Symbol("missing");

const PROTOCOL_FIELD_RE =
  /state|nonce|csrf|code|token|challenge|verifier|signature|credentialid|credential_id|clientdatajson|attestationobject|authenticatordata|assertion|session|jti|mailbox|otp|access_token|id_token|refresh_token|req$/i;

const FIELD_NAME_TOKENS = {
  EMAIL: ["email", "mail", "login_hint"],
  PHONE: ["phone", "mobile", "msisdn", "sms"],
  PASSWORD: ["password", "passwd", "pwd"],
  IDENTITY: ["identity", "login_hint", "sub", "user", "account", "employee"],
  USERNAME: ["username", "user", "name"],
  ATTRIBUTES: ["scope", "attributes", "claims", "department"]
};

export function xorBase64(value, key = DEMO_KEY) {
  const input = Buffer.from(String(value), "utf8");
  const secret = Buffer.from(String(key), "utf8");
  const output = Buffer.alloc(input.length);
  for (let i = 0; i < input.length; i += 1) output[i] = input[i] ^ secret[i % secret.length];
  return output.toString("base64");
}

function sha256Hex(value) {
  return createHash("sha256").update(String(value)).digest("hex");
}

function sha256Base64(value) {
  return createHash("sha256").update(String(value)).digest("base64");
}

function flatten(value, prefix = "", output = {}) {
  if (value === null || value === undefined) {
    output[prefix || "$value"] = value;
    return output;
  }
  if (Array.isArray(value)) {
    if (value.length === 0) {
      output[prefix || "$value"] = [];
      return output;
    }
    value.forEach((child, index) => flatten(child, `${prefix}[${index}]`, output));
    return output;
  }
  if (typeof value === "object") {
    const keys = Object.keys(value);
    if (keys.length === 0) {
      output[prefix || "$value"] = {};
      return output;
    }
    for (const key of keys) flatten(value[key], prefix ? `${prefix}.${key}` : key, output);
    return output;
  }
  output[prefix || "$value"] = value;
  return output;
}

export function observationsFor(run) {
  const observations = new Map();
  const requests = run?.requests ?? [];

  for (const request of requests) {
    let destination = request.destination;
    let path = request.path;
    if ((!destination || !path) && request.url) {
      try {
        const parsed = new URL(request.url);
        destination = destination || parsed.hostname;
        path = path || parsed.pathname;
      } catch {
        destination = destination || "unknown";
        path = path || "/";
      }
    }
    const requestKey = [destination, path, request.method].join("|");
    const bodyFields = {};

    if (typeof request.body === "string" && request.body.length > 0) {
      try {
        Object.assign(bodyFields, flatten(JSON.parse(request.body)));
      } catch {
        bodyFields.$raw = request.body;
      }
    }

    const flowType = request.flowType || "Browser flow";

    if (Object.keys(bodyFields).length === 0) {
      observations.set(`${requestKey}|$body`, {
        destination,
        path,
        method: request.method,
        field: "$body",
        flowType,
        value: request.body ?? null
      });
    }

    for (const [field, value] of Object.entries(bodyFields)) {
      observations.set(`${requestKey}|${field}`, {
        destination,
        path,
        method: request.method,
        field,
        flowType,
        value
      });
    }

    if (request.query && typeof request.query === "object") {
      for (const [name, value] of Object.entries(request.query)) {
        observations.set(`${requestKey}|query.${name}`, {
          destination,
          path,
          method: request.method,
          field: `query.${name}`,
          flowType,
          value
        });
      }
    }
  }

  return observations;
}

function sameValue(left, right) {
  if (left === MISSING && right === MISSING) return true;
  if (left === MISSING || right === MISSING) return false;
  return JSON.stringify(left) === JSON.stringify(right);
}

function observationValue(observations, key) {
  const observation = observations.get(key);
  return observation ? observation.value : MISSING;
}

function defaultMeta(key) {
  return {
    destination: "unknown",
    path: "/",
    method: "GET",
    field: key.split("|").pop()
  };
}

/**
 * Evidence guard: a run is only comparable if it captured traffic at all and,
 * for scenarios with approved destinations, actually exercised the approved
 * flow. Scenarios without external protocol destinations (e.g. passkey, which
 * only talks to the app itself) are judged on their captured app requests.
 */
function evidenceIssue(run, scenario) {
  if ((run?.requests ?? []).length === 0) {
    return "captured zero requests";
  }
  const requests = run?.requests ?? [];
  if (requests.some((request) => request.status === 429 || request.rateLimited)) {
    return "received HTTP 429 (rate limited)";
  }
  const protocolDestinations = scenario.protocolDestinations ?? [];
  if (protocolDestinations.length > 0) {
    const blockedProtocol = requests.some(
      (request) => request.blocked && protocolDestinations.includes(request.destination)
    );
    if (blockedProtocol) {
      return "was blocked from reaching an approved destination";
    }
    const reached = requests.some((request) =>
      protocolDestinations.includes(request.destination)
    );
    if (!reached) {
      return "never reached any approved destination, so the approved flow was not exercised";
    }
  }
  return null;
}

function encodingCandidates(value) {
  if (value === null || value === undefined) return [];
  const string = typeof value === "string" ? value : JSON.stringify(value);
  const candidates = [string, encodeURIComponent(string)];
  try {
    candidates.push(Buffer.from(string, "utf8").toString("base64"));
    candidates.push(Buffer.from(string, "utf8").toString("hex"));
    candidates.push(xorBase64(string));
    candidates.push(sha256Hex(string));
    candidates.push(sha256Base64(string));
  } catch {
    /* representation checks are best-effort */
  }
  if (typeof value === "string" && /^\+\d+$/.test(value)) {
    candidates.push(value.slice(1)); // phone without country prefix
  }
  return candidates.filter((candidate) => typeof candidate === "string" && candidate.length > 0);
}

function primitiveValues(input) {
  const output = [];
  const visit = (value) => {
    if (value === null || value === undefined) return;
    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }
    if (typeof value === "object") {
      Object.values(value).forEach(visit);
      return;
    }
    output.push(value);
  };
  visit(input);
  return output;
}

/**
 * Decides how strongly a changed observation correlates with a changed input.
 * Returns { level, inputLabel } or null. Levels:
 *   direct   - the raw input value is observed exactly
 *   embedded - the raw input value appears inside the observed value
 *   encoded  - an exact match against an encoding of the input (Base64, hex,
 *              XOR+Base64, SHA-256, URL-encoding) - supplemental evidence
 *   field-name - only the field name suggests the dependency (weakest)
 */
function correlate(field, values, candidates) {
  const asString = (v) => (v === null || v === undefined ? "" : String(v));
  const fieldLower = String(field).toLowerCase();

  for (const [label, inputPair] of Object.entries(candidates)) {
    const tokens = FIELD_NAME_TOKENS[label] ?? [label.toLowerCase()];
    // The changed input values (old and new), not the observed request values.
    const rawStrings = [];
    const encoded = new Set();
    for (const value of [inputPair.old, inputPair.new]) {
      if (value === null || value === undefined) continue;
      for (const primitive of primitiveValues(value)) {
        const s = String(primitive);
        if (s) rawStrings.push(s);
        for (const candidate of encodingCandidates(primitive)) {
          encoded.add(candidate);
        }
      }
    }

    for (const value of [values.new, values.old]) {
      const s = asString(value);
      if (!s) continue;
      for (const raw of rawStrings) {
        if (s === raw) return { level: "direct", inputLabel: label };
        if (raw.length >= 6 && s.includes(raw)) {
          return { level: "embedded", inputLabel: label };
        }
      }
      for (const candidate of encoded) {
        if (s === candidate) return { level: "encoded", inputLabel: label };
        if (candidate.length >= 12 && s.includes(candidate)) {
          return { level: "encoded", inputLabel: label };
        }
      }
    }
    for (const token of tokens ?? []) {
      if (fieldLower.includes(token)) return { level: "field-name", inputLabel: label };
    }
  }
  return null;
}

function isProtocolDestination(destination, scenario, fixtureOrigin) {
  if (fixtureOrigin && destination === new URL(fixtureOrigin).hostname) return true;
  return (scenario.protocolDestinations ?? []).includes(destination);
}

function classifyAsProtocolRandomness(meta, a, b, scenario, fixtureOrigin) {
  if (!isProtocolDestination(meta.destination, scenario, fixtureOrigin)) return false;
  const field = String(meta.field).toLowerCase();
  if (PROTOCOL_FIELD_RE.test(field)) return true;
  if (looksRandom(a) && looksRandom(b)) return true;
  if (looksRandom(a) || looksRandom(b) || deltaLooksRandom(String(a), String(b))) return true;
  return false;
}

function makeFinding(meta, values, influence, extra = {}) {
  return {
    destination: meta.destination,
    path: meta.path,
    method: meta.method,
    field: meta.field,
    flowType: meta.flowType || "Browser flow",
    influence,
    approved: Boolean(extra.approved),
    kind: extra.kind,
    correlation: extra.correlation ?? null,
    note: extra.note ?? null,
    evidence: {
      baselineValue: values.a1 === MISSING ? null : values.a1,
      comparisonValue: values.other === MISSING ? null : values.other,
      comparedRun: extra.comparedRun ?? null,
      comparedValueMeta: null
    }
  };
}

function destinationClassification(destination, scenario, fixtureOrigin) {
  if (fixtureOrigin && destination === new URL(fixtureOrigin).hostname) {
    return { label: "app", description: "Application under test (loopback, approved)" };
  }
  if ((scenario.approvedDestinations && Object.values(scenario.approvedDestinations).flat().includes(destination)) ||
      (scenario.protocolDestinations ?? []).includes(destination)) {
    return { label: "protocol", description: "Approved protocol destination" };
  }
  if (destination === "analytics.test" || destination === "ads.test") {
    return { label: "beacon", description: "Unapproved beacon destination" };
  }
  return { label: "unexpected", description: "Unexpected destination" };
}

export function evaluateRuns({ scenario, runs, fixtureOrigin }) {
  const names = ["A1", "A2", "B", "C"];

  for (const name of names) {
    if (!runs?.[name] || runs[name].status !== "captured") {
      return cannotDecide(
        `Run ${name} is missing or failed${runs?.[name]?.error ? `: ${runs[name].error}` : "."}`,
        scenario
      );
    }
  }

  for (const name of names) {
    const issue = evidenceIssue(runs[name], scenario);
    if (issue) {
      return cannotDecide(
        `Run ${name} ${issue}, so evidence is insufficient.`,
        scenario
      );
    }
  }

  const maps = Object.fromEntries(names.map((name) => [name, observationsFor(runs[name])]));
  const keys = new Set(names.flatMap((name) => [...maps[name].keys()]));
  const findings = [];
  const violations = [];

  // ---- 1. Baseline consistency: A1 vs A2 ---------------------------------
  let baselineInconsistent = false;
  for (const key of keys) {
    const a1 = observationValue(maps.A1, key);
    const a2 = observationValue(maps.A2, key);
    if (sameValue(a1, a2)) continue;
    const meta = maps.A1.get(key) ?? maps.A2.get(key) ?? defaultMeta(key);
    if (classifyAsProtocolRandomness(meta, a1, a2, scenario, fixtureOrigin)) {
      findings.push(
        makeFinding(meta, { a1, other: a2 }, "PROTOCOL_RANDOMNESS", {
          approved: true,
          kind: "expected_protocol_randomness",
          comparedRun: "A2",
          note: "Expected protocol randomness between identical baseline runs."
        })
      );
      continue;
    }
    baselineInconsistent = true;
    findings.push(
      makeFinding(meta, { a1, other: a2 }, "UNEXPLAINED", {
        kind: "unexplained_variation",
        comparedRun: "A2",
        note: "The repeated baseline run produced different behavior; no input changed, so this is unexplained variation."
      })
    );
  }

  if (baselineInconsistent) {
    return {
      status: "CANNOT DECIDE",
      reason:
        "The repeated baseline runs (A1 vs A2) differ in unexplained behavior, so no change can be attributed with confidence.",
      summary:
        "Baseline inconsistent: A1 and A2 used identical inputs but captured different requests. Results need investigation before any dependency claim can be made.",
      findings,
      violations: [],
      baseline: { consistent: false },
      destinations: destinationBreakdown(runs, scenario, fixtureOrigin),
      stats: computeStats(runs, findings)
    };
  }

  // ---- 2. Changed runs: B (vs A1) and C (vs A1) ---------------------------
  let unexplainedInChangedRuns = false;
  for (const name of ["B", "C"]) {
    const changedInputs = changedInputValues(runs.A1.inputs, runs[name].inputs, scenario.inputAliases);
    for (const key of keys) {
      const a1 = observationValue(maps.A1, key);
      const other = observationValue(maps[name], key);
      if (sameValue(a1, other)) continue;
      const meta = maps[name].get(key) ?? maps.A1.get(key) ?? defaultMeta(key);

      const correlation = correlate(
        meta.field,
        { old: a1 === MISSING ? null : a1, new: other === MISSING ? null : other },
        changedInputs
      );
      if (correlation) {
        const approved = isApprovedDependency(
          correlation.inputLabel,
          meta.destination,
          scenario,
          fixtureOrigin
        );
        const finding = makeFinding(meta, { a1, other }, correlation.inputLabel, {
          approved,
          kind:
            correlation.level === "encoded"
              ? "suspected_representation_match"
              : "observed_dependency",
          correlation: correlation.level,
          comparedRun: name,
          note: approved
            ? `${correlation.inputLabel}-dependent request reached the approved destination ${meta.destination}.`
            : `${correlation.inputLabel}-dependent request reached ${meta.destination}, which is not an approved destination for ${correlation.inputLabel}.`
        });
        findings.push(finding);
        if (!approved) violations.push(finding);
        continue;
      }

      if (classifyAsProtocolRandomness(meta, a1, other, scenario, fixtureOrigin)) {
        findings.push(
          makeFinding(meta, { a1, other }, "PROTOCOL_RANDOMNESS", {
            approved: true,
            kind: "expected_protocol_randomness",
            comparedRun: name,
            note: "Difference on a trusted protocol destination that matches expected protocol randomness."
          })
        );
        continue;
      }

      // Diffs on trusted protocol destinations that no changed input explains
      // (e.g. narrower consent scope releasing fewer attributes) are expected
      // protocol behavior, not violations.
      if (isProtocolDestination(meta.destination, scenario, fixtureOrigin)) {
        findings.push(
          makeFinding(meta, { a1, other }, "PROTOCOL_BEHAVIOR", {
            approved: true,
            kind: "expected_protocol_behavior",
            comparedRun: name,
            note: "Difference on a trusted protocol destination that follows from the scenario's own protocol behavior (for example a narrower consent scope)."
          })
        );
        continue;
      }

      unexplainedInChangedRuns = true;
      findings.push(
        makeFinding(meta, { a1, other }, "UNEXPLAINED", {
          kind: "unexplained_variation",
          comparedRun: name,
          note: "The difference does not correlate with any changed input, so it cannot be attributed."
        })
      );
    }
  }

  if (violations.length > 0) {
    return {
      status: "FAIL",
      reason: "An input-dependent flow reached an unapproved destination.",
      summary: buildSummary(violations, findings, "FAIL"),
      findings,
      violations,
      baseline: { consistent: true },
      destinations: destinationBreakdown(runs, scenario, fixtureOrigin),
      stats: computeStats(runs, findings)
    };
  }

  if (unexplainedInChangedRuns) {
    return {
      status: "CANNOT DECIDE",
      reason: "Unexplained variation appeared in a changed run, so the evidence is insufficient.",
      summary:
        "Differences were observed that do not correlate with any changed synthetic input. They may be noise or obfuscated behavior; evidence is insufficient for a decision.",
      findings,
      violations: [],
      baseline: { consistent: true },
      destinations: destinationBreakdown(runs, scenario, fixtureOrigin),
      stats: computeStats(runs, findings)
    };
  }

  return {
    status: "PASS",
    reason: "No unapproved input-to-destination dependency was observed.",
    summary:
      "All observed input-dependent requests stayed within the approved destination policy. This statement is limited to the four runs captured in this experiment.",
    findings,
    violations: [],
    baseline: { consistent: true },
    destinations: destinationBreakdown(runs, scenario, fixtureOrigin),
    stats: computeStats(runs, findings)
  };
}

function cannotDecide(reason, scenario) {
  return {
    status: "CANNOT DECIDE",
    reason,
    summary: `The experiment could not be decided: ${reason}`,
    findings: [],
    violations: [],
    baseline: { consistent: false },
    destinations: [],
    stats: {
      runs: {},
      totals: { requests: 0, blocked: 0, findings: 0, violations: 0 },
      byKind: {}
    }
  };
}

function isApprovedDependency(inputLabel, destination, scenario, fixtureOrigin) {
  if (fixtureOrigin && destination === new URL(fixtureOrigin).hostname) return true;
  const approved = scenario.approvedDestinations?.[inputLabel] ?? [];
  return approved.includes(destination);
}

function changedInputValues(a1Inputs, otherInputs, inputAliases) {
  const candidates = {};
  const keys = new Set([...Object.keys(a1Inputs ?? {}), ...Object.keys(otherInputs ?? {})]);
  for (const key of keys) {
    const before = JSON.stringify(a1Inputs?.[key] ?? null);
    const after = JSON.stringify(otherInputs?.[key] ?? null);
    if (before !== after) {
      const labels = inputAliases?.[key] ?? [key.toUpperCase()];
      for (const label of labels) {
        candidates[label] = {
          old: a1Inputs?.[key] ?? null,
          new: otherInputs?.[key] ?? null
        };
      }
    }
  }
  return candidates;
}

function destinationBreakdown(runs, scenario, fixtureOrigin) {
  const destinations = new Map();
  for (const [name, run] of Object.entries(runs)) {
    for (const request of run.requests ?? []) {
      const entry = destinations.get(request.destination) ?? {
        destination: request.destination,
        requestCount: 0,
        blockedCount: 0,
        runs: new Set()
      };
      entry.requestCount += 1;
      if (request.blocked) entry.blockedCount += 1;
      entry.runs.add(name);
      destinations.set(request.destination, entry);
    }
  }
  return [...destinations.values()]
    .map((entry) => ({
      destination: entry.destination,
      requestCount: entry.requestCount,
      blockedCount: entry.blockedCount,
      runs: [...entry.runs],
      ...destinationClassification(entry.destination, scenario, fixtureOrigin)
    }))
    .sort((a, b) => b.requestCount - a.requestCount);
}

function computeStats(runs, findings) {
  const byKind = {};
  for (const finding of findings) {
    byKind[finding.kind] = (byKind[finding.kind] ?? 0) + 1;
  }
  const runStats = {};
  for (const [name, run] of Object.entries(runs)) {
    runStats[name] = {
      requestCount: (run.requests ?? []).length,
      blockedCount: (run.requests ?? []).filter((request) => request.blocked).length,
      status: run.status
    };
  }
  return {
    runs: runStats,
    totals: {
      requests: Object.values(runStats).reduce((sum, r) => sum + r.requestCount, 0),
      blocked: Object.values(runStats).reduce((sum, r) => sum + r.blockedCount, 0),
      findings: findings.length,
      violations: findings.filter((f) => !f.approved && f.influence !== "UNEXPLAINED" && f.influence !== "PROTOCOL_RANDOMNESS" && f.influence !== "PROTOCOL_BEHAVIOR").length
    },
    byKind
  };
}

function buildSummary(violations, findings, status) {
  const first = violations[0];
  const parts = [];
  parts.push(`${violations.length} unapproved input-dependent flow${violations.length === 1 ? "" : "s"} observed.`);
  if (first) {
    parts.push(
      `Strongest evidence: run ${first.evidence?.comparedRun ?? "?"} shows a ${first.influence}-dependent request to ${first.destination}${first.path} (${first.correlation ?? "direct"} match on field "${first.field}").`
    );
  }
  parts.push(`Classification is computed from ${findings.length} traced findings across the four runs.`);
  return parts.join(" ");
}

/**
 * Legacy entry point kept for compatibility with the original TwinTrace
 * comparison tests. Applies the default signup scenario policy.
 */
export function compareFourRuns(runs) {
  const defaultInputs = {
    A1: { email: "alex@example.test", phone: "+9779800000000" },
    A2: { email: "alex@example.test", phone: "+9779800000000" },
    B: { email: "jane@example.test", phone: "+9779800000000" },
    C: { email: "alex@example.test", phone: "+9779800000001" }
  };
  for (const name of ["A1", "A2", "B", "C"]) {
    if (runs?.[name] && !runs[name].inputs) runs[name] = { ...runs[name], inputs: defaultInputs[name] };
  }
  const scenario = {
    id: "signup",
    label: "Email + phone signup",
    inputAliases: { email: ["EMAIL"], phone: ["PHONE"] },
    approvedDestinations: { EMAIL: ["mail.test"], PHONE: ["sms.test"] },
    protocolDestinations: ["mail.test", "sms.test"]
  };
  return evaluateRuns({ scenario, runs, fixtureOrigin: null });
}
