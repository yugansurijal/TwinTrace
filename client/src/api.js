const BASE = import.meta.env.VITE_API_URL || "/api";
const DEMO_STORE_KEY = "twintrace_static_demo_v1";

export class ApiError extends Error {
  constructor(message, status, field) {
    super(message);
    this.status = status;
    this.field = field;
  }
}

const STATIC_SCENARIOS = [
  {
    id: "signup",
    label: "Email + phone signup",
    category: "demo",
    supported: true,
    short: "Classic TwinTrace differential demo: a signup form that sends an email and phone number.",
    description:
      "A controlled signup form collects a synthetic email and phone. In the leaky variant, an XOR + Base64 encoded email is sent to analytics.test on blur and via the instrumented server flow.",
    approvedDestinations: { EMAIL: ["mail.test"], PHONE: ["sms.test"] },
    unapprovedDestinations: ["analytics.test", "ads.test"],
    runPlan: [
      { label: "A1", inputs: { email: "alex@example.test", phone: "+9779800000000" } },
      { label: "A2", inputs: { email: "alex@example.test", phone: "+9779800000000" } },
      { label: "B", inputs: { email: "jane@example.test", phone: "+9779800000000" } },
      { label: "C", inputs: { email: "alex@example.test", phone: "+9779800000001" } }
    ]
  },
  {
    id: "oauth",
    label: "OAuth 2.0 / OIDC (simulated)",
    category: "auth",
    supported: true,
    short: "Simulated Google-style OAuth consent & PKCE authorization-code flow.",
    description:
      "Exercises a local simulated OAuth provider (accounts.oauth-sim.test) with PKCE S256 and four-run differential comparison.",
    approvedDestinations: { IDENTITY: ["accounts.oauth-sim.test"] },
    unapprovedDestinations: ["analytics.test"],
    runPlan: [
      { label: "A1", inputs: { identity: "sam.oak@oauth-sim.test", scope: "openid email profile" } },
      { label: "A2", inputs: { identity: "sam.oak@oauth-sim.test", scope: "openid email profile" } },
      { label: "B", inputs: { identity: "maria.reed@oauth-sim.test", scope: "openid email profile" } },
      { label: "C", inputs: { identity: "sam.oak@oauth-sim.test", scope: "openid email" } }
    ]
  }
];

function loadDemoStore() {
  try {
    const raw = localStorage.getItem(DEMO_STORE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    /* ignore storage errors */
  }
  return { user: null, users: [], projects: [], experiments: [] };
}

function saveDemoStore(store) {
  try {
    localStorage.setItem(DEMO_STORE_KEY, JSON.stringify(store));
  } catch {
    /* ignore storage errors */
  }
}

function buildDemoExperiment(projectId, { scenario = "signup", variant = "leaky" }) {
  const id = `demo-${Date.now().toString(36)}`;
  const now = Date.now();
  const verdict = variant === "leaky" ? "FAIL" : variant === "fixed" ? "PASS" : "CANNOT DECIDE";
  const reason =
    variant === "leaky"
      ? "EMAIL-dependent encoded data reached analytics.test (unapproved destination)."
      : variant === "fixed"
        ? "No unapproved input-to-destination dependency was observed."
        : "The repeated baseline runs (A1 vs A2) differ in unexplained behavior (random value sent to ads.test).";

  const findings =
    variant === "leaky"
      ? [
          {
            kind: "suspected_representation_match",
            flowType: "Server flow",
            influence: "EMAIL",
            destination: "analytics.test",
            path: "/collect",
            method: "POST",
            field: "value",
            approved: false,
            correlation: "encoded",
            note: "EMAIL-dependent encoded request reached analytics.test via the instrumented test server.",
            evidence: { comparedRun: "B", baselineValue: "FQkBHlQ=", comparisonValue: "Hg4bXlQ=" }
          }
        ]
      : variant === "fixed"
        ? [
            {
              kind: "observed_dependency",
              flowType: "Server flow",
              influence: "EMAIL",
              destination: "mail.test",
              path: "/send",
              method: "POST",
              field: "email",
              approved: true,
              correlation: "direct",
              note: "EMAIL-dependent request reached the approved destination mail.test.",
              evidence: { comparedRun: "B", baselineValue: "alex@example.test", comparisonValue: "jane@example.test" }
            }
          ]
        : [
            {
              kind: "unexplained_variation",
              flowType: "Browser flow",
              influence: "UNEXPLAINED",
              destination: "ads.test",
              path: "/event",
              method: "POST",
              field: "value",
              approved: false,
              note: "A1 and A2 used identical inputs but produced different random values.",
              evidence: { comparedRun: "A2", baselineValue: "random-A1", comparisonValue: "random-A2" }
            }
          ];

  return {
    id,
    project_id: projectId,
    projectId,
    scenario,
    variant,
    status: "completed",
    result: verdict,
    verdict,
    reason,
    summary: reason,
    created_at: now,
    createdAt: now,
    finished_at: now,
    finishedAt: now,
    runs: [
      { label: "A1", status: "captured", inputs: { email: "alex@example.test", phone: "+9779800000000" }, requests: [] },
      { label: "A2", status: "captured", inputs: { email: "alex@example.test", phone: "+9779800000000" }, requests: [] },
      { label: "B", status: "captured", inputs: { email: "jane@example.test", phone: "+9779800000000" }, requests: [] },
      { label: "C", status: "captured", inputs: { email: "alex@example.test", phone: "+9779800000001" }, requests: [] }
    ],
    findings,
    violations: findings.filter((f) => !f.approved && f.influence !== "UNEXPLAINED"),
    destinations: [
      { destination: "mail.test", label: "protocol", description: "Approved protocol destination", requestCount: 4, blockedCount: 0 },
      { destination: "sms.test", label: "protocol", description: "Approved protocol destination", requestCount: 4, blockedCount: 0 },
      ...(variant === "leaky"
        ? [{ destination: "analytics.test", label: "beacon", description: "Unapproved beacon destination", requestCount: 4, blockedCount: 0 }]
        : variant === "noisy"
          ? [{ destination: "ads.test", label: "beacon", description: "Unapproved beacon destination", requestCount: 4, blockedCount: 0 }]
          : [])
    ]
  };
}

function handleStaticDemo(path, { method = "GET", body } = {}) {
  const store = loadDemoStore();

  if (path === "/auth/register" && method === "POST") {
    const email = String(body?.email || "").trim().toLowerCase();
    const password = String(body?.password || "");
    if (!email || password.length < 8) {
      throw new ApiError("Enter a valid email and a password of at least 8 characters.", 400);
    }
    const existing = store.users.find((u) => u.email === email);
    if (existing) {
      throw new ApiError("An account with this email already exists.", 409);
    }
    const user = {
      id: `u-${Date.now().toString(36)}`,
      email,
      displayName: body?.displayName || email.split("@")[0],
      password,
      createdAt: Date.now()
    };
    store.users.push(user);
    store.user = { id: user.id, email: user.email, displayName: user.displayName, createdAt: user.createdAt };
    saveDemoStore(store);
    return { user: store.user };
  }

  if (path === "/auth/login" && method === "POST") {
    const email = String(body?.email || "").trim().toLowerCase();
    const password = String(body?.password || "");
    let user = store.users.find((u) => u.email === email);
    if (!user) {
      // Allow signing in directly in static demo mode with any valid email + password
      user = {
        id: `u-${Date.now().toString(36)}`,
        email,
        displayName: email.split("@")[0],
        password,
        createdAt: Date.now()
      };
      store.users.push(user);
    } else if (user.password !== password) {
      throw new ApiError("Invalid email or password.", 401);
    }
    store.user = { id: user.id, email: user.email, displayName: user.displayName, createdAt: user.createdAt };
    saveDemoStore(store);
    return { user: store.user };
  }

  if (path === "/auth/logout" && method === "POST") {
    store.user = null;
    saveDemoStore(store);
    return { ok: true };
  }

  if (path === "/auth/me") {
    if (!store.user) throw new ApiError("Not authenticated.", 401);
    return { user: store.user };
  }

  if (path === "/projects" && method === "GET") {
    return { projects: store.projects };
  }

  if (path === "/projects" && method === "POST") {
    const project = {
      id: `proj-${Date.now().toString(36)}`,
      name: body?.name || "Demo project",
      description: body?.description || "",
      created_at: Date.now(),
      createdAt: Date.now()
    };
    store.projects.unshift(project);
    saveDemoStore(store);
    return { project };
  }

  if (path.startsWith("/projects/") && method === "GET") {
    const id = path.split("/")[2];
    const project = store.projects.find((p) => p.id === id) || store.projects[0] || { id, name: "Demo project" };
    return { project, experiments: store.experiments.filter((e) => e.projectId === project.id) };
  }

  if (path.startsWith("/projects/") && method === "DELETE") {
    const id = path.split("/")[2];
    store.projects = store.projects.filter((p) => p.id !== id);
    saveDemoStore(store);
    return { ok: true };
  }

  if (path === "/experiments" && method === "POST") {
    const experiment = buildDemoExperiment(body?.projectId, body || {});
    experiment._pollStep = 0;
    store.experiments.unshift(experiment);
    saveDemoStore(store);
    return { experiment };
  }

  if (path.startsWith("/experiments?")) {
    return { experiments: store.experiments };
  }

  if (path === "/experiments" && method === "GET") {
    return { experiments: store.experiments };
  }

  if (path.endsWith("/status") && path.startsWith("/experiments/")) {
    const id = path.split("/")[2];
    const experiment = store.experiments.find((e) => e.id === id) || store.experiments[0];
    if (!experiment) {
      return { status: "failed", error: "Experiment not found." };
    }
    const labels = ["A1", "A2", "B", "C"];
    const step = typeof experiment._pollStep === "number" ? experiment._pollStep : 4;
    if (step < 4) {
      experiment._pollStep = step + 1;
      saveDemoStore(store);
      return {
        status: "running",
        result: null,
        progress: {
          totalRuns: 4,
          completedRuns: step,
          currentRun: labels[step]
        }
      };
    }
    return {
      status: "completed",
      result: experiment.result || experiment.verdict || "PASS",
      progress: { totalRuns: 4, completedRuns: 4, currentRun: null }
    };
  }

  if (path.startsWith("/experiments/")) {
    const id = path.split("/")[2];
    const experiment = store.experiments.find((e) => e.id === id) || store.experiments[0];
    return { experiment, status: experiment?.status || "completed", result: experiment?.result };
  }

  if (path === "/stats") {
    const exps = store.experiments;
    const byScenarioMap = {};
    for (const e of exps) {
      const k = `${e.scenario}|${e.variant}`;
      byScenarioMap[k] = {
        scenario: e.scenario,
        variant: e.variant,
        count: (byScenarioMap[k]?.count || 0) + 1
      };
    }
    return {
      projects: store.projects.length,
      experiments: exps.length,
      byResult: {
        PASS: exps.filter((e) => (e.result || e.status) === "PASS").length,
        FAIL: exps.filter((e) => (e.result || e.status) === "FAIL").length,
        "CANNOT DECIDE": exps.filter((e) => (e.result || e.status) === "CANNOT DECIDE").length
      },
      recent: exps.slice(0, 8),
      scenarioBreakdown: Object.values(byScenarioMap)
    };
  }

  if (path === "/lab/scenarios") {
    return { scenarios: STATIC_SCENARIOS };
  }

  if (path.startsWith("/lab/scenarios/")) {
    const id = path.split("/")[3];
    return { scenario: STATIC_SCENARIOS.find((s) => s.id === id) || STATIC_SCENARIOS[0] };
  }

  return {};
}

async function request(path, { method = "GET", body } = {}) {
  let response;
  try {
    response = await fetch(`${BASE}${path}`, {
      method,
      credentials: BASE.startsWith("http") ? "include" : "same-origin",
      headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
  } catch {
    return handleStaticDemo(path, { method, body });
  }

  const contentType = response.headers.get("content-type") ?? "";
  if (response.status === 404 || (response.ok && !contentType.includes("application/json"))) {
    // Static host (e.g. Netlify) without Express backend: use local browser demo mode.
    return handleStaticDemo(path, { method, body });
  }

  let data = null;
  if (contentType.includes("application/json")) {
    data = await response.json().catch(() => null);
  }

  if (!response.ok) {
    throw new ApiError(
      data?.error ?? `Request failed (${response.status}).`,
      response.status,
      data?.field
    );
  }
  return data;
}

export const api = {
  register: (payload) => request("/auth/register", { method: "POST", body: payload }),
  login: (payload) => request("/auth/login", { method: "POST", body: payload }),
  logout: () => request("/auth/logout", { method: "POST" }),
  me: () => request("/auth/me"),
  changePassword: (payload) => request("/auth/change-password", { method: "POST", body: payload }),
  logoutAll: () => request("/auth/logout-all", { method: "POST" }),

  stats: () => request("/stats"),

  projects: () => request("/projects"),
  project: (id) => request(`/projects/${id}`),
  createProject: (payload) => request("/projects", { method: "POST", body: payload }),
  updateProject: (id, payload) => request(`/projects/${id}`, { method: "PATCH", body: payload }),
  deleteProject: (id) => request(`/projects/${id}`, { method: "DELETE" }),

  experiments: (filters = {}) => {
    const params = new URLSearchParams(
      Object.entries(filters).filter(([, value]) => value !== undefined && value !== "")
    );
    const query = params.toString();
    return request(`/experiments${query ? `?${query}` : ""}`);
  },
  experiment: (id) => request(`/experiments/${id}`),
  experimentStatus: (id) => request(`/experiments/${id}/status`),
  createExperiment: (payload) => request("/experiments", { method: "POST", body: payload }),

  labScenarios: () => request("/lab/scenarios"),
  labScenario: (id) => request(`/lab/scenarios/${id}`)
};

export const SCENARIO_LABELS = {
  signup: "Email + phone signup",
  password: "Email + password",
  oauth: "OAuth 2.0 / OIDC (simulated)",
  magic: "Email magic link",
  "otp-email": "Email OTP",
  "otp-sms": "SMS OTP",
  passkey: "Passkey / WebAuthn",
  sso: "Enterprise SSO (simulated)"
};

export function formatDateTime(ts) {
  if (!ts) return "Not available";
  const date = new Date(ts);
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });
}
