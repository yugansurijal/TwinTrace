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
