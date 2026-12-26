import { parseCookies } from "./cookies.js";
import { sha256Hex } from "../lib/util.js";
import { ValidationError } from "../lib/validate.js";

export function createAuthMiddleware({ config, repos }) {
  function resolveUser(req) {
    const cookies = parseCookies(req.headers.cookie);
    const token = cookies[config.cookieName];
    if (!token) return null;
    const session = repos.sessions.find(sha256Hex(token));
    if (!session) return null;
    const user = repos.users.byId(session.user_id);
    if (!user) return null;
    return { user, session, token };
  }

  return {
    resolveUser,
    // Attaches req.user when a valid session exists; never rejects.
    attachUser(req, _res, next) {
      const resolved = resolveUser(req);
      if (resolved) {
        req.user = resolved.user;
        req.sessionToken = resolved.token;
      }
      next();
    },
    // Protects API routes. 401 JSON when unauthenticated.
    requireAuth(req, res, next) {
      const resolved = resolveUser(req);
      if (!resolved) {
        res.status(401).json({ error: "Authentication required." });
        return;
      }
      req.user = resolved.user;
      req.sessionToken = resolved.token;
      next();
    },
    // Wraps a handler so that an invalid request body becomes a 400 response.
    withValidation(handler) {
      return async (req, res, next) => {
        try {
          await handler(req, res, next);
        } catch (error) {
          if (error instanceof ValidationError) {
            res.status(400).json({ error: error.message, field: error.field });
            return;
          }
          next(error);
        }
      };
    }
  };
}
