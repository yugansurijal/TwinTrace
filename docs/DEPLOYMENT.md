# Deployment guide

TwinTrace is designed to run **locally or on a single trusted host**. It executes
headless Chromium and deliberately only talks to loopback + locally-fulfilled
`.test` hostnames.

## 1. Requirements

| Requirement | Notes |
|---|---|
| Node.js >= 22.5 | needed for the built-in `node:sqlite` module |
| ~4 GB RAM | one experiment drives one headless Chromium at a time |
| Playwright Chromium | `npx playwright install chromium` (downloads ~130 MB once) |
| Writable data directory | SQLite file + WAL files |

## 2. Build

```bash
npm install
npm run build        # produces client/dist
npx playwright install chromium
```

## 3. Configure

Copy `.env.example` and export the variables you need. In production set:

```bash
export NODE_ENV=production
export PORT=4000
export HOST=127.0.0.1                 # keep loopback unless you front it with a proxy
export DB_PATH=/var/lib/twintrace/twintrace.db
export SESSION_SECRET=$(openssl rand -hex 32)
export IDP_SIGNING_SECRET=$(openssl rand -hex 32)
```

`SESSION_SECRET` / `IDP_SIGNING_SECRET` are **server-side only** and must never be
exposed in frontend environment variables or committed to Git. If unset, an
ephemeral secret is generated at boot and all sessions expire on restart.

## 4. Run

```bash
npm start             # node src/index.js
```

Startup performs, in order:

1. opens/creates the SQLite database and applies pending migrations
2. marks experiments interrupted by a restart as failed (so the UI never polls forever)
3. starts the login rate limiter
4. mounts the API, the controlled fixture application and the production SPA
5. binds the listener and recomputes the fixture origin from the actual port

Health check: `GET /health` → `{"status":"ok","app":"TwinTrace API"}`.

### Persistent storage

- `DB_PATH` file (SQLite + `*.db-wal` / `*.db-shm` siblings) — projects, experiments, evidence, users, sessions. Back it up like any database file; the schema is migrated automatically at startup.
- The fixture's magic-link tokens, OTP codes and inbox deliveries are **in-memory by design** and disappear on restart.

## 5. Chromium notes

- The engine launches `chromium.launch({ headless: true })` with
  `--no-sandbox --disable-dev-shm-usage` and background networking disabled.
- The passkey scenario requires Chromium's CDP virtual authenticator; other
  browsers are not supported for engine runs.
- If the Chromium build is missing, experiments return
  `CANNOT DECIDE` with a `NOT SUPPORTED`/browser-failure reason instead of failing silently.

## 6. Deployment limitations (honest list)

- **Single process, serialized experiments.** The engine queue runs one
  experiment at a time by design (isolation + deterministic captures).
- **Loopback-only fixtures.** The controlled fixture and simulated providers
  are intended for local browser contexts; they are not hardened as public
  internet services.
- **No HTTPS termination** is built in. If you expose the UI beyond localhost,
  put a reverse proxy in front and keep `NODE_ENV=production` so cookies are
  marked `Secure`.
- **Do not claim cloud "serverless" hosting** for the engine: persistent
  browser execution needs a long-running process with Chromium available
  (a small VM or container works; we have not verified any specific provider
  and make no claim about one).
- Docker image: `node:24-slim` plus the Playwright dependency set
  (`npx playwright install-deps chromium`) is a reasonable base; build and
  mount a volume for the database.

## 7. Upgrades and data

Migrations run automatically and are tracked in `schema_migrations`. Never
edit applied migration files; add a new numbered file in
`server/src/db/migrations/`.
