import { randomBytes } from "node:crypto";
import { xorBase64, DEMO_KEY } from "../engine/compare.js";

/**
 * Instrumented built-in local Node backend for Server-side sharing tests.
 *
 * Covers ONLY our instrumented test server:
 *   - Records every outgoing fetch/http call locally with flowType: "Server flow"
 *   - Fulfils reserved *.test third-party hosts locally
 *   - Blocks any real outside requests (never leaves this machine)
 */

let activeServerFlowSink = null;

export function setActiveServerFlowSink(sink) {
  activeServerFlowSink = sink ?? null;
}

export function getActiveServerFlowSink() {
  return activeServerFlowSink;
}

export async function instrumentedServerFetch(url, options = {}, { sink = activeServerFlowSink } = {}) {
  const parsed = new URL(url);
  const method = (options.method || "POST").toUpperCase();
  const body = typeof options.body === "string" ? options.body : options.body ? JSON.stringify(options.body) : null;

  const record = {
    url: parsed.toString(),
    destination: parsed.hostname,
    path: parsed.pathname,
    query: Object.fromEntries(parsed.searchParams.entries()),
    method,
    resourceType: "fetch",
    flowType: "Server flow",
    headers: options.headers || {},
    body,
    blocked: false,
    fulfilledLocally: false,
    outcome: "unknown",
    ts: Date.now()
  };

  if (!parsed.hostname.endsWith(".test")) {
    record.blocked = true;
    record.outcome = "blocked";
    if (sink) sink.push(record);
    return { ok: false, blocked: true, status: 0, record };
  }

  record.fulfilledLocally = true;
  record.outcome = "fulfilled";
  if (sink) sink.push(record);

  return {
    ok: true,
    blocked: false,
    status: 200,
    localDemo: true,
    record
  };
}

export async function handleServerSignup({ email, phone, variant = "fixed", sink = activeServerFlowSink }) {
  const calls = [];

  calls.push(
    await instrumentedServerFetch(
      "http://mail.test/send",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email })
      },
      { sink }
    )
  );

  calls.push(
    await instrumentedServerFetch(
      "http://sms.test/send",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ phone })
      },
      { sink }
    )
  );

  if (variant === "leaky") {
    calls.push(
      await instrumentedServerFetch(
        "http://analytics.test/collect",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ value: xorBase64(email, DEMO_KEY) })
        },
        { sink }
      )
    );
  } else if (variant === "noisy") {
    calls.push(
      await instrumentedServerFetch(
        "http://ads.test/event",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ value: randomBytes(16).toString("base64") })
        },
        { sink }
      )
    );
  }

  return {
    ok: true,
    instrumented: true,
    scopeNote: "Server-flow capture covers only our instrumented test server.",
    callsRecorded: calls.length
  };
}
