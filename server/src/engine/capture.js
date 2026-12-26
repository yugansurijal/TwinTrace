import { truncate } from "../lib/util.js";

/**
 * Playwright network control.
 *
 * Every request is captured before it can reach the network:
 *   - fixture origin           -> recorded, then continued to loopback
 *   - reserved *.test hosts    -> recorded, then fulfilled locally (never leave
 *                                 the machine). OAuth/SSO provider hosts are
 *                                 proxied to the local simulated provider.
 *   - anything else            -> recorded and blocked
 *
 * WebSockets are closed and service workers are disabled at context level.
 */

const SIM_HOST_PREFIXES = {
  "accounts.oauth-sim.test": "/fixture/__idp__",
  "sso.corpsim.test": "/fixture/__sso__"
};

const DELIVERY_HOSTS = new Set(["mail.test", "sms.test"]);

const SAFE_HEADER_ALLOWLIST = [
  "content-type",
  "origin",
  "referer",
  "user-agent",
  "accept",
  "accept-language",
  "authorization",
  "cache-control",
  "pragma",
  "sec-fetch-dest",
  "sec-fetch-mode",
  "sec-fetch-site",
  "upgrade-insecure-requests"
];

const CORS_HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type, authorization, x-requested-with",
  "x-twintrace-simulated": "true"
};

function headersFor(request) {
  const all = request.headers();
  const picked = {};
  for (const [name, value] of Object.entries(all)) {
    if (SAFE_HEADER_ALLOWLIST.includes(name) || name.startsWith("x-")) {
      picked[name] = value;
    }
  }
  return picked;
}

function queryOf(url) {
  const output = {};
  for (const [key, value] of url.searchParams.entries()) {
    output[key] = value;
  }
  return output;
}

export function createCaptureSink() {
  const records = [];
  return {
    records,
    push(record) {
      record.seq = records.length + 1;
      records.push(record);
      return record;
    }
  };
}

export async function installNetworkControl(context, { fixtureOrigin, sink, onDelivery }) {
  const fixtureUrl = new URL(fixtureOrigin);

  async function handler(route) {
    const request = route.request();
    let url;
    try {
      url = new URL(request.url());
    } catch {
      await route.abort("blockedbyclient").catch(() => {});
      return;
    }

    const record = sink.push({
      url: request.url(),
      destination: url.hostname,
      path: url.pathname,
      query: queryOf(url),
      method: request.method(),
      resourceType: request.resourceType(),
      headers: headersFor(request),
      body: safeBody(request),
      blocked: false,
      fulfilledLocally: false,
      outcome: "unknown",
      ts: Date.now()
    });

    try {
      if (url.origin === fixtureUrl.origin) {
        record.outcome = "continued";
        await route.continue();
        return;
      }

      if (url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "::1") {
        // Loopback traffic that is not the fixture app itself is not trusted.
        record.blocked = true;
        record.outcome = "blocked";
        await route.abort("blockedbyclient");
        return;
      }

      if (request.method() === "OPTIONS") {
        record.fulfilledLocally = true;
        record.outcome = "fulfilled";
        await route.fulfill({
          status: 204,
          headers: { ...CORS_HEADERS, "access-control-max-age": "600" }
        });
        return;
      }

      if (url.hostname.endsWith(".test")) {
        record.fulfilledLocally = true;
        record.outcome = "fulfilled";

        const prefix = SIM_HOST_PREFIXES[url.hostname];
        if (prefix) {
          await fulfillProxiedSimProvider(route, url, prefix, fixtureUrl);
          return;
        }

        if (DELIVERY_HOSTS.has(url.hostname)) {
          await recordDelivery(onDelivery, url, record);
        }

        await route.fulfill({
          status: 200,
          headers: { ...CORS_HEADERS, "content-type": "application/json" },
          body: JSON.stringify({
            received: true,
            localDemo: true,
            destination: url.hostname,
            path: url.pathname
          })
        });
        return;
      }

      record.blocked = true;
      record.outcome = "blocked";
      await route.abort("blockedbyclient");
    } catch (error) {
      // Context closed mid-run: keep the record, do not fail the capture loop.
      record.note = `route handling error: ${error?.message ?? "unknown"}`;
    }
  }

  await context.route("**/*", handler);
  if (typeof context.routeWebSocket === "function") {
    context.routeWebSocket("**/*", (socket) => socket.close());
  }
}

function safeBody(request) {
  try {
    const body = request.postData();
    if (body === null) return null;
    return truncate(body);
  } catch {
    return null;
  }
}

/**
 * Proxies *.test provider traffic to the local simulated provider endpoints
 * served by the fixture app on loopback. redirect: "manual" keeps redirects
 * explicit so the browser-visible evidence stays accurate.
 */
async function fulfillProxiedSimProvider(route, url, prefix, fixtureUrl) {
  const request = route.request();
  const target = new URL(prefix + url.pathname + url.search, fixtureUrl.origin);

  const headers = {
    "content-type": request.headers()["content-type"] ?? "application/json"
  };
  const authorization = request.headers()["authorization"];
  if (authorization) headers.authorization = authorization;
  headers["x-tt-sim-host"] = url.hostname;

  let body;
  if (request.method() !== "GET" && request.method() !== "HEAD") {
    body = request.postData() ?? undefined;
  }

  let response;
  try {
    response = await fetch(target, {
      method: request.method(),
      headers,
      body,
      redirect: "manual"
    });
  } catch (error) {
    await route.fulfill({
      status: 502,
      headers: CORS_HEADERS,
      body: JSON.stringify({ error: `simulated provider unavailable: ${error?.message}` })
    });
    return;
  }

  const responseHeaders = { ...CORS_HEADERS };
  response.headers.forEach((value, name) => {
    if (["content-type", "location", "cache-control"].includes(name)) {
      responseHeaders[name] = value;
    }
  });

  const buffer = Buffer.from(await response.arrayBuffer());

  // Playwright cannot fulfil document navigations with raw 3xx responses
  // (the browser fails the redirect), so simulated provider redirects are
  // delivered as an immediate meta-refresh hop page. The destination URL is
  // still a captured request, so the evidence stays complete.
  if (response.status >= 300 && response.status < 400 && responseHeaders.location) {
    const target = responseHeaders.location;
    await route.fulfill({
      status: 200,
      headers: { ...CORS_HEADERS, "content-type": "text/html; charset=utf-8" },
      body: `<!doctype html><html><head><meta charset="utf-8">
<meta http-equiv="refresh" content="0;url=${target}">
<script>window.location.replace(${JSON.stringify(target)});</script></head>
<body>Redirecting…</body></html>`
    });
    return;
  }

  await route.fulfill({
    status: response.status,
    headers: responseHeaders,
    body: buffer
  });
}

async function recordDelivery(onDelivery, url, record) {
  if (typeof onDelivery !== "function") return;
  try {
    let payload = {};
    if (typeof record.body === "string" && record.body.length > 0) {
      try {
        payload = JSON.parse(record.body);
      } catch {
        payload = { raw: record.body };
      }
    }
    await onDelivery({
      host: url.hostname,
      path: url.pathname,
      payload
    });
  } catch {
    /* delivery recording is best-effort; capture already holds the evidence */
  }
}
