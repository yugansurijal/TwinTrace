<div align="center">

<img src="assets/twintrace-logo-white.png" alt="TwinTrace logo" width="420">

### Your Data. Your Privacy. Your Right.

A privacy-flow auditing platform that shows, with request-level evidence, which input influenced which network destination.

![Status](https://img.shields.io/badge/Status-Production_Ready-blue)
![Domain](https://img.shields.io/badge/Domain-Cybersecurity-red)
![Focus](https://img.shields.io/badge/Focus-Differential_Testing-green)

React · Vite · Node.js · Express · SQLite · Playwright · Chromium

[Overview](#overview) ·
[How it works](#how-twintrace-works) ·
[Authentication Lab](#authentication-lab) ·
[Installation](#installation) ·
[Tests](#running-the-tests) ·
[Screenshots](#screenshots) ·
[Limitations](#security-limitations)

</div>

---

## Overview

**TwinTrace is a standalone, controlled privacy-flow auditing platform.** It helps developers understand whether changing a particular input in an application changes the information sent to other destinations. It does this through controlled experiments and browser request observation rather than source-code inspection alone.

The central concept is **differential testing**: run the same flow repeatedly while changing one synthetic input at a time, capture every network request in isolated browser contexts, and attribute every observed difference to a specific input — or honestly report that it cannot be attributed.

> TwinTrace executes **built-in fixture applications only**. You cannot point it at arbitrary websites, it never submits real third-party data, never collects real credentials, and every external-looking destination (including the simulated OAuth/SSO providers) is fulfilled locally on reserved `.test` hostnames.

### The problem

People share email addresses and phone numbers online every day without knowing:

- where that information goes,
- who receives it,
- whether it is shared without permission,
- how these transfers are hidden behind encodings like Base64, hex or XOR scrambling.

### Why differential testing matters

Reading source code cannot prove where data flows at runtime: bundled marketing scripts, obfuscated beacons and third-party tags hide behavior. And capturing traffic once cannot attribute it: a request that contains an encoded value proves nothing unless you can show the value *changes with the input*.

Differential testing solves attribution. If the email is the only thing that changes between two runs and a request body changes too — in raw, URL-encoded, Base64, hex, XOR+Base64 or SHA-256 form — that request *depends on the email*, wherever it goes.

## How TwinTrace works

```mermaid
flowchart LR
    U[User creates a project] --> E[Experiment: four isolated browser runs]
    E --> F[Controlled fixture app<br/>served on loopback]
    F --> N[Network control<br/>captures, fulfils or blocks every request]
    N --> C[Comparison engine<br/>baseline + input attribution]
    C --> V[Verdict: PASS / FAIL / CANNOT DECIDE]
    V --> R[Evidence, reports JSON + PDF]
```

1. The user creates a project and starts an experiment (a scenario + an app variant).
2. The engine executes **four isolated runs** (A1, A2, B, C), each in a fresh Chromium browser context.
3. The controlled fixture app — served by the TwinTrace server on loopback — behaves like a real signup or sign-in flow, including (depending on the variant) a privacy leak.
4. Every request is captured before it can reach the network: approved `.test` destinations are fulfilled locally; anything unexpected is blocked and recorded.
5. The comparison engine attributes every difference between runs to an input (or to expected protocol randomness) and computes the verdict **from the evidence**.
6. Results, findings, violations and full request evidence are stored in SQLite and exportable as JSON or PDF.

### The four-run methodology

| Run | Email | Phone | Purpose |
|---|---|---|---|
| A1 | Original | Original | Records the starting behavior |
| A2 | Original | Original (repeat) | Detects unexplained variation or randomness |
| B | Changed | Original | Isolates email-dependent requests |
| C | Original | Changed | Isolates phone-dependent requests |

Verdicts are computed, never predetermined:

| Verdict | Meaning |
|:---:|---|
| ✅ **PASS** | No unapproved input→destination dependency was observed in the tested runs. Never a claim of universal safety. |
| ❌ **FAIL** | An input-dependent flow reached an unapproved destination. Every violation is traceable to captured requests. |
| ⚠️ **CANNOT DECIDE** | Baseline runs disagreed (e.g. genuine randomness), a run failed, captured zero requests, or evidence was insufficient. Honest inconclusiveness instead of false confidence. |

Expected demo outcomes for the built-in signup fixture (computed by the engine from real captures):

| Variant | Behavior | Expected verdict |
|---|---|:---:|
| **Leaky** | Sends an XOR + Base64 encoded email to `analytics.test` on email-field blur | ❌ FAIL |
| **Fixed** | Talks only to approved destinations | ✅ PASS |
| **Noisy** | Additionally sends a fresh cryptographic random value to `ads.test` every run | ⚠️ CANNOT DECIDE |

### Comparison engine details

- First compares **A1 vs A2**. Differences there mean unexplained variation → `CANNOT DECIDE` (no violations are claimed from an unstable baseline).
- Then compares **B vs A1** and **C vs A1** and attributes every difference to the changed input using:
  - direct observation of the value,
  - containment (value embedded in a larger string),
  - **representation matching**: URL-encoding, Base64, hex, XOR+Base64 (with the demo key) and SHA-256 — reported as *supplemental evidence*, not proof of arbitrary encryption detection,
  - field-name correlation as the weakest signal.
- Distinguishes **directly observed data**, **observed dependency**, **suspected representation match**, **unexplained variation** and **expected protocol randomness**.
- Never classifies a nonce, authorization code, token or challenge as a privacy violation: protocol randomness on trusted destinations is reported as expected behavior.

## Authentication Lab

TwinTrace ships a dedicated **Authentication Lab** with seven controlled scenarios, each producing evidence from actual browser execution — never hardcoded results:

| Scenario | What is exercised |
|---|---|
| **Email + phone signup** | The classic four-run demo with the leaky / fixed / noisy variants |
| **Email + password** | Controlled registration; passwords stay in the app (they must!), welcome email via `mail.test` |
| **OAuth 2.0 / OIDC** | Full authorization-code flow with **state validation and PKCE (S256)** against a locally simulated provider — labeled `SIMULATED OAUTH PROVIDER — NOT GOOGLE` |
| **Email magic link** | One-time token delivered by the mock provider, opened from the test-only inbox, verified by the fixture API |
| **Email OTP** | Six-digit code, mock delivery, test inbox, verification |
| **SMS OTP** | Same for synthetic phone numbers via `sms.test` |
| **Passkey / WebAuthn** | Real `navigator.credentials` ceremonies against Chromium's **CDP virtual authenticator**; private keys never leave the authenticator |
| **Enterprise SSO** | Simulated corporate OIDC provider (`sso.corpsim.test`) with attribute-release consent |

**Authentication-specific run plans.** Each scenario defines which synthetic input changes in each run — OAuth changes the synthetic identity (run B) and the consent scope (run C), magic link and email OTP change the email, SMS OTP changes the phone, passkeys use separate test usernames, SSO changes the employee identity or permitted attributes. Protocol values (`state`, authorization codes, code verifiers, tokens, challenges, signatures, OTP codes) are classified as **expected protocol randomness**, not violations, and never destabilize the baseline.

**Honest capability reporting.** Scenarios that cannot run in a deployment are marked `NOT SUPPORTED` / `CANNOT DECIDE` — never falsely passed. Every scenario page documents its flow diagram, involved local components, synthetic inputs, destination policy, protocol-randomness note and limitations.

### OAuth simulation, magic links, OTP and passkeys in short

- **OAuth:** the app performs a *technically accurate* authorization-code flow — real state checks, real PKCE verification, a real token exchange over fetch — against a provider that is entirely local. No Google service, cookie, token or password is ever involved.
- **Magic link / OTP:** deliveries are recorded by the mock providers (`mail.test`, `sms.test`) and surfaced through a test-only inbox page. No real email or SMS is ever sent, and no production tokens are exposed.
- **Passkeys:** registration and authentication ceremonies run through the browser WebAuthn API with a software authenticator. TwinTrace captures the *application requests* around the ceremonies, never private key material. Requires Chromium; environments without it report `NOT SUPPORTED`.

## Architecture

```
┌──────────────────────────────────────────────────────────────────────┐
│                        Browser (user, human)                         │
│      React 19 SPA — dashboard, projects, Auth Lab, results           │
└──────────────────────────────┬───────────────────────────────────────┘
                               │ /api (session cookie)
┌──────────────────────────────▼───────────────────────────────────────┐
│                  TwinTrace server (Express, loopback)                │
│  ┌────────────┐ ┌────────────┐ ┌─────────────┐ ┌──────────────────┐  │
│  │ Auth       │ │ Projects   │ │ Experiments │ │ Lab metadata     │  │
│  │ scrypt +   │ │ CRUD       │ │ queue +     │ │ scenario         │  │
│  │ sessions   │ │ ownership  │ │ results     │ │ registry         │  │
│  └────────────┘ └────────────┘ └─────────────┘ └──────────────────┘  │
│  ┌──────────────────────────┐  ┌──────────────────────────────────┐  │
│  │ SQLite (node:sqlite)     │  │ Reports: JSON + PDF (Chromium)   │  │
│  └──────────────────────────┘  └──────────────────────────────────┘  │
│  ┌────────────────────────────────────────────────────────────────┐  │
│  │ Controlled fixture app (/fixture) + simulated IdPs (/fixture)  │  │
│  └────────────────────────────────────────────────────────────────┘  │
└──────────────────────────────┬───────────────────────────────────────┘
                               │ drives
┌──────────────────────────────▼───────────────────────────────────────┐
│        Playwright engine — one fresh Chromium context per run        │
│   Network control: capture everything, fulfil *.test locally,        │
│   block everything else, close WebSockets, forbid service workers    │
└──────────────────────────────────────────────────────────────────────┘
```

Technology stack:

| Layer | Technology |
|---|---|
| Frontend | React 19, React Router 7, Vite 6 |
| Backend | Node.js ≥ 22.5, Express 4 |
| Storage | SQLite via `node:sqlite` (migration runner; data-access layer isolated for a future PostgreSQL swap) |
| Browser automation | Playwright + Chromium (headless) |
| Auth | scrypt password hashing, server-side sessions, HttpOnly cookies |
| Reports | Structured JSON + branded PDF via Chromium print |
| Tests | Node.js built-in test runner (unit, integration, E2E) |

<<<<<<< HEAD
## Run locally

Requirements: Node.js 20 or newer.

```sh
npm install
npx playwright install chromium
npm run dev
```

The web app serves two pages from one Vite project: the controlled signup
fixture at `http://127.0.0.1:5173` and the TwinTrace workspace at
`http://127.0.0.1:5173/app.html`. The API listens at `http://127.0.0.1:4000`.
Run the backend tests with `npm test --workspace=server` and build the frontend
with `npm run build --workspace=client`.

## Applications
=======
## Features
>>>>>>> 7c8502a8dfb67884cca04402c4c1db3edc68b3bd

- User registration, login, logout, change password, logout-everywhere; scrypt hashing; HttpOnly + SameSite cookies (Secure in production); login rate limiting; input validation; server-side ownership enforcement on every query.
- Professional dashboard with real statistics, verdict donut, scenario breakdown, recent activity and empty states (no fake numbers).
- Project management: create, view, edit, delete-with-confirmation, experiment history.
- Four-run differential experiments on the leaky / fixed / noisy signup fixture.
- Authentication Lab with seven scenarios, flow diagrams, run plans, limitations, and per-scenario experiment runs.
- Live experiment progress; result page with four-run comparison, findings, violations, destination breakdown, per-run request timeline and evidence.
- Experiment history with filters; JSON and PDF report downloads; experiment persistence in SQLite.
- Strict safety: loopback binding, `.test` destinations fulfilled locally, unexpected destinations blocked, service workers disabled, WebSockets closed, isolated contexts, timeouts, serialized experiment queue, no arbitrary target URLs.

## Installation

Requirements: **Node.js ≥ 22.5** (for the built-in `node:sqlite`) and network access once for `npm install`. Chromium is fetched by Playwright.

<<<<<<< HEAD
The workspace adds user accounts and project organisation, backed by the Express API (`server/workspace.js`). Experiments run on demand; results are not persisted as run history and there is no report export.

## Roadmap
=======
```bash
git clone https://github.com/SuprimOjha/TwinTrace.git
cd TwinTrace
npm install            # installs all workspaces
npx playwright install chromium   # downloads the matching Chromium build
```
>>>>>>> 7c8502a8dfb67884cca04402c4c1db3edc68b3bd

### Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `4000` | API bind port (loopback by default) |
| `HOST` | `127.0.0.1` | API bind address |
| `DB_PATH` | `<repo>/data/twintrace.db` | SQLite location (created + migrated automatically) |
| `NODE_ENV` | `development` | `production` enables Secure cookies + serves `client/dist` |
| `SESSION_SECRET` | ephemeral | Server-side signing secret (never exposed to the frontend) |
| `IDP_SIGNING_SECRET` | falls back to `SESSION_SECRET` | Signs simulated provider codes/tokens |
| `SESSION_TTL_DAYS` | `7` | Session lifetime |
| `RUN_TIMEOUT_MS` | `90000` | Per-run timeout |
| `STEP_TIMEOUT_MS` | `20000` | Per-automation-step timeout |
| `EXPERIMENT_TIMEOUT_MS` | `300000` | Whole-experiment budget |
| `LOGIN_RATE_WINDOW_MS` | `900000` | Rate-limit window |
| `LOGIN_RATE_MAX_FAILURES` | `5` | Failures before lockout |
| `LOG_LEVEL` | `info` | `debug`, `info`, `warn`, `error` |

See `.env.example`. If `SESSION_SECRET` is unset, an ephemeral secret is generated and sessions reset on restart (fine for local development).

### Running locally (development)

```bash
npm run dev
# API on http://127.0.0.1:4000 (fixtures on /fixture)
# Vite dev server on http://127.0.0.1:5173 (proxies /api)
```

### Running the tests

```bash
npm test          # unit + integration (comparison engine, auth, engine, lab, reports)
npm run test:e2e  # end-to-end against the production build (builds the client if needed)
npm run test:all  # everything
```

77 tests in six suites. Browser tests run experiments for real — the full suite takes a few minutes. Actual results at the time of writing: **77 pass / 0 fail**.

### Building for production

```bash
npm run build     # builds client/dist
NODE_ENV=production npm start   # serves API + built client + fixtures
```

Production startup binds to loopback by default, applies the database migrations, resets experiments interrupted by a restart (so nothing polls forever), and serves the SPA with a client-side routing fallback. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Screenshots

| | |
|---|---|
| ![Landing](docs/screenshots/landing.png) | ![Dashboard](docs/screenshots/dashboard.png) |
| *Landing page* | *Dashboard with real statistics* |
| ![Authentication Lab](docs/screenshots/auth-lab.png) | ![OAuth scenario detail](docs/screenshots/lab-oauth-detail.png) |
| *Authentication Lab* | *OAuth scenario with flow diagram and run plan* |
| ![Experiment result](docs/screenshots/experiment-result.png) | ![History](docs/screenshots/history.png) |
| *Result page: four-run comparison, findings, evidence* | *Experiment history* |
| ![Reports](docs/screenshots/reports.png) | |
| *Report download interface* | |

## Security limitations

- **Controlled fixtures only.** TwinTrace does not scan or audit third-party websites. There is deliberately no way to enter an arbitrary target URL.
- **Synthetic data only.** All inputs are generated test values; experiment evidence never contains real personal data or real credentials. User passwords for TwinTrace itself are hashed with scrypt and never logged.
- **All destinations are local.** `analytics.test`, `ads.test`, `mail.test`, `sms.test`, the simulated providers — everything is fulfilled inside the runner. The block-everything-else rule is enforced per request.
- **Representation matching is supplemental.** Base64/hex/XOR/SHA-256 correlation is evidence of *possible* encoding, not proof of arbitrary or keyed encryption. TwinTrace cannot reliably identify every transformed value and says so in every report.
- **PASS is not safety.** A PASS documents what four runs observed — nothing more. Reports and the UI state this explicitly.

## Known limitations

- Only the scripted interactions of the built-in fixtures are tested; server-to-server data sharing after the capture window is invisible.
- The virtual authenticator replaces real hardware for passkeys; attestation verification is simplified (challenge + origin).
- The simulated providers use a local HMAC secret instead of asymmetric keys and implement only the authorization-code flow.
- Login rate limiting is in-memory; multi-node deployments need a shared store.
- Playwright + Chromium need a writable `HOME` and modest RAM (~4 GB is comfortable for one experiment at a time).

## Future improvements

- Scenario SDK: define new controlled fixtures as data, not code.
- Parallel run execution with per-run network namespaces.
- PostgreSQL adapter behind the existing data-access layer.
- Content-Security-Policy hardening and per-experiment sandbox profiles.
- Signed, timestamped report exports.

## Ethical use

TwinTrace is intended for **defensive cybersecurity, authorized testing and privacy education** only. It audits built-in fixture applications with synthetic data, and it is deliberately unable to test arbitrary external websites or submit real third-party data.

---

<div align="center">

**TwinTrace: because what happens to your data should never be a secret.**

</div>
