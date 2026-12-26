import fs from "node:fs";
import path from "node:path";
import express from "express";
import { loadConfig, shouldLog } from "./config.js";
import { openDatabase, migrate } from "./db/index.js";
import {
  createUsersRepo,
  createSessionsRepo,
  createProjectsRepo,
  createExperimentsRepo
} from "./repos/index.js";
import { createAuthMiddleware } from "./auth/middleware.js";
import { createLoginRateLimiter } from "./auth/rateLimit.js";
import { createAuthRoutes } from "./routes/auth.js";
import { createProjectRoutes } from "./routes/projects.js";
import { createExperimentRoutes } from "./routes/experiments.js";
import { createStatsRoutes } from "./routes/stats.js";
import { createLabRoutes } from "./routes/lab.js";
import { createFixtureRouter } from "./fixtures/app.js";
import { createExperimentQueue } from "./engine/queue.js";
import { buildJsonReport } from "./reports/json.js";
import { renderPdfReport } from "./reports/pdf.js";

function log(config, level, message) {
  if (shouldLog(config, level)) {
    console.log(`[${level}] ${message}`);
  }
}

export function createApp(context) {
  const { config, repos, rateLimiter } = context;
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", false);
  app.use(express.json({ limit: "64kb" }));

  const auth = createAuthMiddleware({ config, repos });

  app.get("/health", (_req, res) => {
    res.json({ status: "ok", app: "TwinTrace API", version: "1.0.0" });
  });

  app.use("/api/auth", createAuthRoutes({ config, repos, rateLimiter, auth }));
  app.use("/api/projects", createProjectRoutes({ repos, auth }));
  app.use("/api/experiments", createExperimentRoutes({ repos, auth, queue: context.queue, config }));
  app.use("/api/stats", createStatsRoutes({ repos, auth }));
  app.use("/api/lab", createLabRoutes({ auth }));

  // ---- Report downloads -----------------------------------------------------
  app.get("/api/experiments/:id/report.json", auth.requireAuth, (req, res) => {
    const experiment = repos.experiments.byId(req.params.id, req.user.id);
    if (!experiment) {
      res.status(404).json({ error: "Experiment not found." });
      return;
    }
    if (experiment.status !== "completed") {
      res.status(409).json({ error: "Experiment is not completed yet." });
      return;
    }
    const project = repos.projects.byId(experiment.projectId, req.user.id);
    const report = buildJsonReport({ experiment, project, user: req.user });
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="twintrace-${experiment.id}.json"`
    );
    res.json(report);
  });

  app.get("/api/experiments/:id/report.pdf", auth.requireAuth, async (req, res, next) => {
    try {
      const experiment = repos.experiments.byId(req.params.id, req.user.id);
      if (!experiment) {
        res.status(404).json({ error: "Experiment not found." });
        return;
      }
      if (experiment.status !== "completed") {
        res.status(409).json({ error: "Experiment is not completed yet." });
        return;
      }
      const project = repos.projects.byId(experiment.projectId, req.user.id);
      const pdf = await renderPdfReport({
        experiment,
        project: repos.projects.publicFields(project),
        user: repos.users.publicFields(req.user),
        assetsDir: config.assetsDir
      });
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="twintrace-${experiment.id}.pdf"`
      );
      res.send(pdf);
    } catch (error) {
      next(error);
    }
  });

  // ---- Controlled fixture application ---------------------------------------
  app.use("/fixture", context.fixtureRouter.router ?? context.fixtureRouter);

  // ---- Static client build (production) --------------------------------------
  if (config.clientDistDir && fs.existsSync(path.join(config.clientDistDir, "index.html"))) {
    app.use(express.static(config.clientDistDir, { index: false }));
    // SPA fallback for client-side routing.
    app.use((req, res, next) => {
      if (req.method !== "GET" || req.path.startsWith("/api/") || req.path.startsWith("/fixture/")) {
        next();
        return;
      }
      res.sendFile(path.join(config.clientDistDir, "index.html"));
    });
  }

  app.use((req, res) => {
    res.status(404).json({ error: "Not found." });
  });

  // eslint-disable-next-line no-unused-vars
  app.use((error, req, res, _next) => {
    log(config, "error", `Unhandled error on ${req.method} ${req.path}: ${error.message}`);
    const status = error.status ?? 500;
    res.status(status).json({
      error: status === 500 ? "Internal server error." : error.message
    });
  });

  return app;
}

export async function startServer(overrides = {}) {
  // Tests may pass explicit overrides; production uses process.env.
  const env = { ...process.env };
  if (overrides.port !== undefined) env.PORT = String(overrides.port);
  if (overrides.host) env.HOST = overrides.host;
  if (overrides.dbPath) env.DB_PATH = overrides.dbPath;
  if (overrides.clientDistDir) env.CLIENT_DIST_DIR = overrides.clientDistDir;
  if (overrides.env) env.NODE_ENV = overrides.env;

  const config = loadConfig(env);
  if (overrides.env) config.production = overrides.env === "production";

  const database = openDatabase(config.dbPath);
  const applied = migrate(database, path.join(path.dirname(new URL(import.meta.url).pathname), "db/migrations"));

  const repos = {
    users: createUsersRepo(database),
    sessions: createSessionsRepo(database),
    projects: createProjectsRepo(database),
    experiments: createExperimentsRepo(database)
  };
  repos.experiments.resetRunning();

  const rateLimiter = createLoginRateLimiter(config.loginRateLimit);
  rateLimiter.start();

  const queue = createExperimentQueue();

  // The fixture is always reached on loopback. `localhost` is used instead of
  // the raw IP because WebAuthn (passkey scenario) rejects IP-address RP IDs.
  const fixtureHost = overrides.fixtureHost || "localhost";
  config.fixtureOrigin = `http://${fixtureHost}:${config.port}`;

  const fixtureRouter = createFixtureRouter({ config });

  const context = { config, repos, rateLimiter, queue, fixtureRouter };
  const app = createApp(context);

  const server = app.listen(config.port, config.host, () => {
    log(config, "info", `TwinTrace API listening at http://${config.host}:${config.port}`);
    log(config, "info", `Controlled fixtures at ${config.fixtureOrigin}/fixture`);
    log(config, "info", `Database at ${config.dbPath} (${applied} migration(s) applied this boot)`);
    if (!overrides.SESSION_SECRET && !process.env.SESSION_SECRET) {
      log(config, "warn", "SESSION_SECRET not set - using an ephemeral secret; sessions reset on restart.");
    }
  });

  return {
    app,
    server,
    config,
    repos,
    rateLimiter,
    queue,
    database,
    async close() {
      await new Promise((resolve) => server.close(resolve));
      rateLimiter.stop();
      database.close();
    }
  };
}
