/* Helpers for presenting experiment results from /api/compare.
   Everything here derives from real backend payloads — nothing is invented. */

export const RUN_NAMES = ["A1", "A2", "B", "C"];

export const STATUS_META = {
  PASS: {
    tone: "good",
    title: "No unapproved flow was identified",
    explanation:
      "The captured experiment shows no input-dependent flow reaching an unapproved destination."
  },
  FAIL: {
    tone: "bad",
    title: "An input-dependent flow reached an unapproved destination",
    explanation:
      "At least one destination outside the approved list received data that depended on the synthetic email or phone value."
  },
  "CANNOT DECIDE": {
    tone: "warn",
    title: "The observations were insufficient",
    explanation:
      "The available evidence contained unexplained variation or missing runs, so the experiment could not reach a verdict."
  }
};

export function statusTone(status) {
  return STATUS_META[status]?.tone ?? "warn";
}

/* Run plan metadata — mirrors server/runs.js INPUTS exactly. */
export const RUN_PLAN = {
  A1: {
    purpose: "Baseline — records the starting behaviour of the application.",
    email: "alex@example.test",
    phone: "+9779800000000",
    emailChanged: false,
    phoneChanged: false
  },
  A2: {
    purpose: "Repeat baseline — repeats A1 to expose random variation.",
    email: "alex@example.test",
    phone: "+9779800000000",
    emailChanged: false,
    phoneChanged: false
  },
  B: {
    purpose: "Email changed — shows what depends on the email value.",
    email: "jane@example.test",
    phone: "+9779800000000",
    emailChanged: true,
    phoneChanged: false
  },
  C: {
    purpose: "Phone changed — shows what depends on the phone value.",
    email: "alex@example.test",
    phone: "+9779800000001",
    emailChanged: false,
    phoneChanged: true
  }
};

export function destinationCount(run) {
  if (!run || run.status !== "captured") return 0;
  return (run.requests ?? []).filter((request) => {
    const destination = request.destination ?? "";
    return (
      destination !== "127.0.0.1" &&
      destination !== "localhost" &&
      destination !== "::1"
    );
  }).length;
}

export function runState(name, result, busy) {
  if (busy) return { kind: "running", label: "Running isolated session…" };
  const run = result?.runs?.[name];
  if (!run) return { kind: "idle", label: "Waiting to run" };
  if (run.status === "error") {
    return { kind: "error", label: `Capture failed — ${run.error ?? "unknown error"}` };
  }
  if (run.status === "captured") {
    const count = destinationCount(run);
    return {
      kind: "captured",
      label: `Captured · ${count} destination ${count === 1 ? "request" : "request(s)"}`
    };
  }
  return { kind: "idle", label: "Waiting to run" };
}

/* Flatten a JSON body the same way server/compare.js does. */
function flatten(value, prefix = "", output = {}) {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    for (const [key, child] of Object.entries(value)) {
      flatten(child, prefix ? `${prefix}.${key}` : key, output);
    }
  } else if (Array.isArray(value)) {
    value.forEach((child, index) => {
      flatten(child, `${prefix}[${index}]`, output);
    });
  } else {
    output[prefix || "$value"] = value;
  }
  return output;
}

function fieldsFor(request) {
  if (!request?.body) return {};
  try {
    return flatten(JSON.parse(request.body));
  } catch {
    return { $raw: request.body };
  }
}

/* Observed value of a finding's field in one run, matched by
   destination + path + method (the same key compare.js uses). */
function observedValue(run, finding) {
  if (!run || run.status !== "captured") return null;
  const match = (run.requests ?? []).find(
    (request) =>
      request.destination === finding.destination &&
      request.path === finding.path &&
      request.method === finding.method
  );
  if (!match) return null;
  const fields = fieldsFor(match);
  if (Object.prototype.hasOwnProperty.call(fields, finding.field)) {
    const value = fields[finding.field];
    if (value === null) return "null";
    if (typeof value === "string") return value;
    return JSON.stringify(value);
  }
  if (finding.field === "$body") return typeof match.body === "string" ? match.body : null;
  if (finding.field === "$raw") return typeof match.body === "string" ? match.body : null;
  return null;
}

export function evidencePerRun(finding, runs) {
  const values = {};
  let differs = false;
  let baseline = null;
  for (const name of RUN_NAMES) {
    const value = observedValue(runs?.[name], finding);
    values[name] = value;
    if (name === "A1") baseline = value;
    else if (baseline !== null && value !== baseline) differs = true;
  }
  return { values, differs };
}

export function findingMeaning(finding) {
  if (finding.influence === "UNEXPLAINED") {
    return "Repeated runs disagreed about this field. The variation is unexplained, so no dependency can be confirmed.";
  }
  const input = finding.influence === "EMAIL" ? "the synthetic email" : "the synthetic phone";
  const approvedLine = finding.approved
    ? `${finding.destination} is the approved destination for ${input === "the synthetic email" ? "email" : "phone"}-dependent data, so this flow is approved.`
    : `${finding.destination} is not an approved destination for ${input === "the synthetic email" ? "email" : "phone"}-dependent data. Unapproved does not automatically mean malicious — it means the flow is outside the demo's approved list.`;
  return `The value changed only when ${input} changed (${finding.influence} influence). ${approvedLine}`;
}
