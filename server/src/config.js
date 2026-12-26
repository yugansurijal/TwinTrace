import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

export function loadConfig(env = process.env) {
  const production = env.NODE_ENV === "production";

  return {
    production,
    appName: "TwinTrace",
    rootDir: ROOT_DIR,
    host: env.HOST || "127.0.0.1",
    port: Number(env.PORT || 4000),
    dbPath: env.DB_PATH
      ? path.resolve(env.DB_PATH)
      : path.join(ROOT_DIR, "data", "twintrace.db"),
    clientDistDir: env.CLIENT_DIST_DIR
      ? path.resolve(env.CLIENT_DIST_DIR)
      : path.join(ROOT_DIR, "client", "dist"),
    assetsDir: path.join(ROOT_DIR, "assets"),
    sessionTtlDays: Number(env.SESSION_TTL_DAYS || 7),
    cookieName: env.COOKIE_NAME || "twintrace_session",
    // Server-side only. Frontend code never receives any of these values.
    sessionSecret:
      env.SESSION_SECRET ||
      env.IDP_SIGNING_SECRET ||
      randomBytes(32).toString("hex"),
    idpSigningSecret:
      env.IDP_SIGNING_SECRET || env.SESSION_SECRET || randomBytes(32).toString("hex"),
    runTimeoutMs: Number(env.RUN_TIMEOUT_MS || 90000),
    stepTimeoutMs: Number(env.STEP_TIMEOUT_MS || 20000),
    experimentTimeoutMs: Number(env.EXPERIMENT_TIMEOUT_MS || 300000),
    loginRateLimit: {
      windowMs: Number(env.LOGIN_RATE_WINDOW_MS || 15 * 60 * 1000),
      maxFailures: Number(env.LOGIN_RATE_MAX_FAILURES || 5)
    },
    logLevel: env.LOG_LEVEL || (production ? "info" : "debug")
  };
}

export function shouldLog(config, level) {
  const order = ["debug", "info", "warn", "error"];
  return order.indexOf(level) >= order.indexOf(config.logLevel);
}
