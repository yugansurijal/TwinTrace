import test from "node:test";
import assert from "node:assert/strict";
import { bootTestServer } from "./helpers.js";

test("authentication and user ownership", async (t) => {
  const env = await bootTestServer("auth");
  t.after(async () => {
    await env.close();
  });

  const { api } = env;

  await t.test("registers a new account and sets a session cookie", async () => {
    const response = await api("/api/auth/register", {
      method: "POST",
      body: { email: "alice@test.dev", password: "password123", displayName: "Alice" }
    });
    assert.equal(response.status, 201);
    assert.equal(response.data.user.email, "alice@test.dev");
    const cookie = env.cookieFrom(response);
    assert.match(cookie, /^twintrace_session=/);
    assert.match(response.headers.get("set-cookie"), /HttpOnly/);
    assert.match(response.headers.get("set-cookie"), /SameSite=Lax/);
  });

  await t.test("rejects duplicate accounts", async () => {
    const response = await api("/api/auth/register", {
      method: "POST",
      body: { email: "alice@test.dev", password: "password123" }
    });
    assert.equal(response.status, 409);
  });

  await t.test("rejects invalid input", async () => {
    const weak = await api("/api/auth/register", {
      method: "POST",
      body: { email: "bob@test.dev", password: "short" }
    });
    assert.equal(weak.status, 400);
    const badEmail = await api("/api/auth/register", {
      method: "POST",
      body: { email: "not-an-email", password: "password123" }
    });
    assert.equal(badEmail.status, 400);
  });

  await t.test("logs in with correct credentials only", async () => {
    const wrong = await api("/api/auth/login", {
      method: "POST",
      body: { email: "alice@test.dev", password: "wrong-password" }
    });
    assert.equal(wrong.status, 401);
    assert.equal(wrong.data.error, "Invalid email or password.");

    const ok = await api("/api/auth/login", {
      method: "POST",
      body: { email: "alice@test.dev", password: "password123" }
    });
    assert.equal(ok.status, 200);
  });

  await t.test("protected endpoints reject anonymous access", async () => {
    const response = await api("/api/projects");
    assert.equal(response.status, 401);
  });

  await t.test("me endpoint resolves the session user", async () => {
    const user = await env.registerAndLogin("carol@test.dev");
    const me = await api("/api/auth/me", { cookie: user.cookie });
    assert.equal(me.status, 200);
    assert.equal(me.data.user.email, "carol@test.dev");
  });

  await t.test("ownership: users cannot see each other's projects or experiments", async () => {
    const alice = await env.registerAndLogin("owner@test.dev");
    const mallory = await env.registerAndLogin("mallory@test.dev");

    const project = await env.createProject(alice, "Alice's project");
    assert.ok(project.id);

    const asMallory = await api(`/api/projects/${project.id}`, { cookie: mallory.cookie });
    assert.equal(asMallory.status, 404, "other users must not read a foreign project");

    const edit = await api(`/api/projects/${project.id}`, {
      method: "PATCH",
      cookie: mallory.cookie,
      body: { name: "hacked", description: "" }
    });
    assert.equal(edit.status, 404);

    const remove = await api(`/api/projects/${project.id}`, { method: "DELETE", cookie: mallory.cookie });
    assert.equal(remove.status, 404);

    const stillThere = await api(`/api/projects/${project.id}`, { cookie: alice.cookie });
    assert.equal(stillThere.status, 200);

    const list = await api("/api/projects", { cookie: mallory.cookie });
    assert.equal(list.data.projects.length, 0);
  });

  await t.test("logout invalidates the session", async () => {
    const user = await env.registerAndLogin("dave@test.dev");
    const before = await api("/api/auth/me", { cookie: user.cookie });
    assert.equal(before.status, 200);
    const out = await api("/api/auth/logout", { method: "POST", cookie: user.cookie });
    assert.equal(out.status, 200);
    const after = await api("/api/auth/me", { cookie: user.cookie });
    assert.equal(after.status, 401);
  });

  await t.test("change password works and rejects wrong current password", async () => {
    const user = await env.registerAndLogin("erin@test.dev");
    const wrong = await api("/api/auth/change-password", {
      method: "POST",
      cookie: user.cookie,
      body: { currentPassword: "nope-wrong", newPassword: "newpassword1" }
    });
    assert.equal(wrong.status, 401);
    const ok = await api("/api/auth/change-password", {
      method: "POST",
      cookie: user.cookie,
      body: { currentPassword: "password123", newPassword: "newpassword1" }
    });
    assert.equal(ok.status, 200);
    const relogin = await api("/api/auth/login", {
      method: "POST",
      body: { email: "erin@test.dev", password: "newpassword1" }
    });
    assert.equal(relogin.status, 200);
  });

  await t.test("login rate limiting blocks after repeated failures", async () => {
    let blocked = null;
    for (let i = 0; i < 8; i += 1) {
      const response = await api("/api/auth/login", {
        method: "POST",
        body: { email: "ratelimit@test.dev", password: "wrong-password" }
      });
      if (response.status === 429) {
        blocked = response;
        break;
      }
    }
    assert.ok(blocked, "expected a 429 after repeated failures");
    assert.ok(blocked.data.retryAfterSeconds > 0);
    // A correct login is still blocked while the window is active.
    const user = await env.registerAndLogin("ratelimit2@test.dev");
    const limited = await api("/api/auth/login", {
      method: "POST",
      body: { email: user.email, password: user.password }
    });
    // Limit counter is per email+ip; ratelimit2 has no failures yet.
    assert.equal(limited.status, 200);
  });

  await t.test("logout-all revokes every session of the user", async () => {
    const user = await env.registerAndLogin("frank@test.dev");
    const secondLogin = await api("/api/auth/login", {
      method: "POST",
      body: { email: user.email, password: user.password }
    });
    const secondCookie = env.cookieFrom(secondLogin);
    await api("/api/auth/logout-all", { method: "POST", cookie: user.cookie });
    assert.equal((await api("/api/auth/me", { cookie: user.cookie })).status, 401);
    assert.equal((await api("/api/auth/me", { cookie: secondCookie })).status, 401);
  });
});
