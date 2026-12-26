import { randomBytes, randomUUID, scrypt as scryptCallback, timingSafeEqual, createHash } from "node:crypto";
import { promisify } from "node:util";
import { mkdir, readFile, writeFile, rename } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scrypt = promisify(scryptCallback);
const DATA_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "data");
const DATA_FILE = path.join(DATA_DIR, "workspace.json");
const SESSION_TTL = 7 * 24 * 60 * 60 * 1000;
const attempts = new Map();

async function readStore() {
  await mkdir(DATA_DIR, { recursive: true });
  try { return JSON.parse(await readFile(DATA_FILE, "utf8")); }
  catch (error) {
    if (error.code !== "ENOENT") throw error;
    return { users: [], sessions: [], projects: [] };
  }
}

async function writeStore(store) {
  await mkdir(DATA_DIR, { recursive: true });
  const temporary = `${DATA_FILE}.tmp`;
  await writeFile(temporary, JSON.stringify(store, null, 2), { mode: 0o600 });
  await rename(temporary, DATA_FILE);
}

function hashToken(token) { return createHash("sha256").update(token).digest("hex"); }
function setSessionCookie(response, token) {
  const attributes = ["HttpOnly", "SameSite=Strict", "Path=/", `Max-Age=${SESSION_TTL / 1000}`];
  if (process.env.NODE_ENV === "production") attributes.push("Secure");
  response.setHeader("Set-Cookie", `twintrace_session=${token}; ${attributes.join("; ")}`);
}
function clearSessionCookie(response) {
  response.setHeader("Set-Cookie", "twintrace_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0");
}
function getCookie(request, name) {
  const pair = (request.headers.cookie || "").split(";").map((item) => item.trim()).find((item) => item.startsWith(`${name}=`));
  return pair ? decodeURIComponent(pair.slice(name.length + 1)) : null;
}
function publicUser(user) { return { id: user.id, email: user.email, createdAt: user.createdAt }; }

function checkRateLimit(request, response, email) {
  const key = `${request.ip}:${email}`;
  const now = Date.now();
  const recent = (attempts.get(key) || []).filter((time) => now - time < 10 * 60 * 1000);
  if (recent.length >= 8) {
    response.status(429).json({ error: "Too many attempts. Wait a few minutes and try again." });
    return false;
  }
  recent.push(now);
  attempts.set(key, recent);
  return true;
}

async function authenticatedUser(request) {
  const token = getCookie(request, "twintrace_session");
  if (!token) return null;
  const store = await readStore();
  const session = store.sessions.find((item) => item.tokenHash === hashToken(token) && item.expiresAt > Date.now());
  if (!session) return null;
  return store.users.find((user) => user.id === session.userId) || null;
}

async function requireAuth(request, response, next) {
  try {
    const user = await authenticatedUser(request);
    if (!user) return response.status(401).json({ error: "Your session has expired. Sign in again." });
    request.user = publicUser(user);
    next();
  } catch {
    response.status(500).json({ error: "Could not verify your session." });
  }
}

export function installWorkspaceRoutes(app) {
  app.post("/api/auth/register", async (request, response) => {
    const email = String(request.body?.email || "").trim().toLowerCase();
    const password = String(request.body?.password || "");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)
      return response.status(400).json({ error: "Enter a valid email address." });
    if (password.length < 10 || password.length > 128)
      return response.status(400).json({ error: "Use a password between 10 and 128 characters." });
    if (!checkRateLimit(request, response, email)) return;

    const store = await readStore();
    if (store.users.some((user) => user.email === email))
      return response.status(409).json({ error: "An account with this email already exists." });

    const salt = randomBytes(16).toString("hex");
    const passwordHash = (await scrypt(password, salt, 64)).toString("hex");
    const user = { id: randomUUID(), email, salt, passwordHash, createdAt: new Date().toISOString() };
    store.users.push(user);
    const token = randomBytes(32).toString("base64url");
    store.sessions = store.sessions.filter((session) => session.expiresAt > Date.now());
    store.sessions.push({ tokenHash: hashToken(token), userId: user.id, expiresAt: Date.now() + SESSION_TTL });
    await writeStore(store);
    setSessionCookie(response, token);
    response.status(201).json({ user: publicUser(user) });
  });

  app.post("/api/auth/login", async (request, response) => {
    const email = String(request.body?.email || "").trim().toLowerCase();
    const password = String(request.body?.password || "");
    if (!checkRateLimit(request, response, email)) return;
    const store = await readStore();
    const user = store.users.find((item) => item.email === email);
    if (!user || password.length > 128)
      return response.status(401).json({ error: "Email or password is incorrect." });
    const candidate = await scrypt(password, user.salt, 64);
    const expected = Buffer.from(user.passwordHash, "hex");
    if (candidate.length !== expected.length || !timingSafeEqual(candidate, expected))
      return response.status(401).json({ error: "Email or password is incorrect." });

    const token = randomBytes(32).toString("base64url");
    store.sessions = store.sessions.filter((session) => session.expiresAt > Date.now());
    store.sessions.push({ tokenHash: hashToken(token), userId: user.id, expiresAt: Date.now() + SESSION_TTL });
    await writeStore(store);
    setSessionCookie(response, token);
    response.json({ user: publicUser(user) });
  });

  app.post("/api/auth/logout", async (request, response) => {
    const token = getCookie(request, "twintrace_session");
    const store = await readStore();
    store.sessions = store.sessions.filter((session) => session.tokenHash !== hashToken(token || ""));
    await writeStore(store);
    clearSessionCookie(response);
    response.json({ status: "signed_out" });
  });

  app.get("/api/auth/me", async (request, response) => {
    const user = await authenticatedUser(request);
    if (!user) return response.status(401).json({ error: "Sign in to continue." });
    response.json({ user: publicUser(user) });
  });

  app.get("/api/projects", requireAuth, async (request, response) => {
    const store = await readStore();
    const projects = store.projects.filter((project) => project.userId === request.user.id)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    response.json({ projects });
  });

  app.post("/api/projects", requireAuth, async (request, response) => {
    const name = String(request.body?.name || "").trim();
    if (name.length < 2 || name.length > 60)
      return response.status(400).json({ error: "Project name must be between 2 and 60 characters." });
    const store = await readStore();
    const project = {
      id: randomUUID(), userId: request.user.id, name, kind: "controlled-demo", status: "ready",
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
    };
    store.projects.push(project);
    await writeStore(store);
    response.status(201).json({ project });
  });

  app.delete("/api/projects/:id", requireAuth, async (request, response) => {
    const store = await readStore();
    const before = store.projects.length;
    store.projects = store.projects.filter((project) => !(project.id === request.params.id && project.userId === request.user.id));
    if (store.projects.length === before) return response.status(404).json({ error: "Project not found." });
    await writeStore(store);
    response.json({ status: "deleted" });
  });
}
