import { Router } from "express";
import {
  requireEmail,
  requirePassword,
  requireString
} from "../lib/validate.js";
import { hashPassword, verifyPassword } from "../auth/passwords.js";
import {
  newSessionToken,
  hashSessionToken,
  serializeSessionCookie,
  clearSessionCookie,
  parseCookies
} from "../auth/cookies.js";

export function createAuthRoutes({ config, repos, rateLimiter, auth }) {
  const router = Router();
  const ttlMs = config.sessionTtlDays * 24 * 60 * 60 * 1000;

  function isHttps(req) {
    return Boolean(req.secure || req.headers["x-forwarded-proto"] === "https");
  }

  function setSession(req, res, token) {
    res.setHeader(
      "Set-Cookie",
      serializeSessionCookie(config.cookieName, token, {
        maxAgeSeconds: Math.floor(ttlMs / 1000),
        secure: config.production && isHttps(req)
      })
    );
  }

  function clearSession(req, res) {
    res.setHeader(
      "Set-Cookie",
      clearSessionCookie(config.cookieName, { secure: config.production && isHttps(req) })
    );
  }

  function clientIp(req) {
    return req.socket?.remoteAddress || "unknown";
  }

  router.post(
    "/register",
    auth.withValidation(async (req, res) => {
      const email = requireEmail(req.body?.email);
      const password = requirePassword(req.body?.password);
      const displayName = req.body?.displayName
        ? requireString(req.body.displayName, "displayName", { min: 1, max: 80 })
        : null;

      if (repos.users.byEmail(email)) {
        res.status(409).json({ error: "An account with this email already exists." });
        return;
      }

      const user = repos.users.create({
        email,
        passwordHash: hashPassword(password),
        displayName
      });
      const token = newSessionToken();
      repos.sessions.create({
        userId: user.id,
        tokenHash: hashSessionToken(token),
        userAgent: req.headers["user-agent"],
        ip: clientIp(req),
        ttlMs
      });
      setSession(req, res, token);
      res.status(201).json({ user: repos.users.publicFields(user) });
    })
  );

  router.post(
    "/login",
    auth.withValidation(async (req, res) => {
      const email = requireEmail(req.body?.email);
      const password = requirePassword(req.body?.password);
      const ip = clientIp(req);

      const limit = rateLimiter.check(email, ip);
      if (!limit.allowed) {
        res.setHeader("Retry-After", String(limit.retryAfterSeconds));
        res.status(429).json({
          error: `Too many failed login attempts. Try again in ${limit.retryAfterSeconds} seconds.`,
          retryAfterSeconds: limit.retryAfterSeconds
        });
        return;
      }

      const user = repos.users.byEmail(email);
      const passwordOk = user ? verifyPassword(password, user.password_hash) : false;
      if (!user || !passwordOk) {
        rateLimiter.recordFailure(email, ip);
        // Same message for unknown account and wrong password.
        res.status(401).json({ error: "Invalid email or password." });
        return;
      }

      rateLimiter.reset(email, ip);
      const token = newSessionToken();
      repos.sessions.create({
        userId: user.id,
        tokenHash: hashSessionToken(token),
        userAgent: req.headers["user-agent"],
        ip,
        ttlMs
      });
      setSession(req, res, token);
      res.json({ user: repos.users.publicFields(user) });
    })
  );

  router.post("/logout", (req, res) => {
    const cookies = parseCookies(req.headers.cookie);
    const token = cookies[config.cookieName];
    if (token) {
      repos.sessions.destroy(hashSessionToken(token));
    }
    clearSession(req, res);
    res.json({ ok: true });
  });

  router.get("/me", auth.attachUser, (req, res) => {
    if (!req.user) {
      res.status(401).json({ error: "Not signed in." });
      return;
    }
    res.json({ user: repos.users.publicFields(req.user) });
  });

  router.post(
    "/change-password",
    auth.requireAuth,
    auth.withValidation(async (req, res) => {
      const currentPassword = requirePassword(req.body?.currentPassword, "currentPassword");
      const newPassword = requirePassword(req.body?.newPassword, "newPassword");
      if (!verifyPassword(currentPassword, req.user.password_hash)) {
        res.status(401).json({ error: "Current password is incorrect." });
        return;
      }
      repos.users.updatePassword(req.user.id, hashPassword(newPassword));
      res.json({ ok: true });
    })
  );

  router.post("/logout-all", auth.requireAuth, (req, res) => {
    repos.sessions.destroyAllForUser(req.user.id);
    clearSession(req, res);
    res.json({ ok: true });
  });

  return router;
}
