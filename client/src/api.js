<<<<<<< HEAD
const API = "/api";

export async function api(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", ...options.headers },
    ...options
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    // /api/compare failures return { status, reason } instead of { error }.
    throw new Error(data.error || data.reason || "Something went wrong.");
  }
  return data;
}
=======
const BASE = "/api";

export class ApiError extends Error {
  constructor(message, status, field) {
    super(message);
    this.status = status;
    this.field = field;
  }
}

async function request(path, { method = "GET", body } = {}) {
  const response = await fetch(`${BASE}${path}`, {
    method,
    credentials: "same-origin",
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });

  let data = null;
  const contentType = response.headers.get("content-type") ?? "";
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
  if (!ts) return "—";
  const date = new Date(ts);
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });
}
>>>>>>> 7c8502a8dfb67884cca04402c4c1db3edc68b3bd
