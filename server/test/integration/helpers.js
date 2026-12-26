import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { startServer } from "../../src/app.js";

/**
 * Boots an isolated TwinTrace server (ephemeral port, fresh SQLite file) for
 * integration tests and returns helpers around the plain HTTP API.
 */
export async function bootTestServer(name) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `twintrace-${name}-`));
  const handles = await startServer({ port: 0, dbPath: path.join(dir, "db.sqlite"), env: "development" });
  const base = `http://127.0.0.1:${handles.config.port}`;

  async function apiCall(path, { method = "GET", body, cookie } = {}) {
    const response = await fetch(`${base}${path}`, {
      method,
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(cookie ? { cookie } : {})
      },
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
    let data = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }
    return { status: response.status, data, headers: response.headers };
  }

  function cookieFrom(response) {
    const setCookie = response.headers.get("set-cookie") ?? "";
    return setCookie.split(";")[0] || null;
  }

  async function registerAndLogin(email, password = "password123") {
    const register = await apiCall("/api/auth/register", {
      method: "POST",
      body: { email, password }
    });
    if (register.status !== 201) {
      throw new Error(`register failed (${register.status}): ${JSON.stringify(register.data)}`);
    }
    const login = await apiCall("/api/auth/login", {
      method: "POST",
      body: { email, password }
    });
    if (login.status !== 200) {
      throw new Error(`login failed (${login.status})`);
    }
    const cookie = cookieFrom(login);
    return { email, password, cookie, userId: register.data.user.id };
  }

  async function createProject(user, name = "Test project") {
    const response = await apiCall("/api/projects", {
      method: "POST",
      cookie: user.cookie,
      body: { name, description: "created by tests" }
    });
    assertOk(response, 201);
    return response.data.project;
  }

  async function runExperiment(user, projectId, scenario, variant, { timeoutMs = 120000 } = {}) {
    const created = await apiCall("/api/experiments", {
      method: "POST",
      cookie: user.cookie,
      body: { projectId, scenario, variant }
    });
    assertOk(created, 202);
    const experimentId = created.data.experiment.id;

    const started = Date.now();
    let status = null;
    while (Date.now() - started < timeoutMs) {
      await sleep(1000);
      status = await apiCall(`/api/experiments/${experimentId}/status`, { cookie: user.cookie });
      assertOk(status, 200);
      if (["completed", "failed"].includes(status.data.status)) break;
    }
    if (!status || !["completed", "failed"].includes(status.data.status)) {
      throw new Error(`experiment ${experimentId} did not finish in time`);
    }
    const full = await apiCall(`/api/experiments/${experimentId}`, { cookie: user.cookie });
    assertOk(full, 200);
    return full.data.experiment;
  }

  function assertOk(response, expected) {
    if (response.status !== expected) {
      throw new Error(
        `expected ${expected} but got ${response.status}: ${JSON.stringify(response.data)}`
      );
    }
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  return {
    ...handles,
    base,
    api: apiCall,
    cookieFrom,
    registerAndLogin,
    createProject,
    runExperiment,
    assertOk,
    sleep,
    cleanupDir: dir
  };
}
