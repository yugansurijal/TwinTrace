# API reference

All endpoints are JSON over HTTP under `/api`. Authentication uses the
`twintrace_session` HttpOnly cookie issued at login/registration. Every
project/experiment/report access is ownership-checked at the query level.

## Health

| Method | Path | Description |
|---|---|---|
| GET | `/health` | Liveness probe (no auth) |

## Authentication

| Method | Path | Body | Description |
|---|---|---|---|
| POST | `/api/auth/register` | `{ email, password, displayName? }` | Create account + session. 409 on duplicate email. Password >= 8 chars. |
| POST | `/api/auth/login` | `{ email, password }` | Session cookie. 401 generic error for unknown account or wrong password. 429 after repeated failures (rate limit, per IP+email). |
| POST | `/api/auth/logout` | — | Destroys the current session. |
| GET | `/api/auth/me` | — | Current user (401 if anonymous). |
| POST | `/api/auth/change-password` | `{ currentPassword, newPassword }` | Verifies current password, rehashes with scrypt. |
| POST | `/api/auth/logout-all` | — | Revokes every session of the user. |

Cookie attributes: `HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age` from
`SESSION_TTL_DAYS`; `Secure` added when `NODE_ENV=production`.

## Projects

| Method | Path | Description |
|---|---|---|
| GET | `/api/projects` | List own projects with experiment counts. |
| POST | `/api/projects` | Create `{ name (2-80), description? (<=500) }`. |
| GET | `/api/projects/:id` | Project + its experiments (404 for foreign projects). |
| PATCH | `/api/projects/:id` | Update name/description. |
| DELETE | `/api/projects/:id` | Delete project and cascade-delete its experiments. |

## Experiments

| Method | Path | Description |
|---|---|---|
| POST | `/api/experiments` | Start `{ projectId, scenario, variant }`. Returns 202 with the experiment id. Scenarios: `signup`, `password`, `oauth`, `magic`, `otp-email`, `otp-sms`, `passkey`, `sso`. Variants: `leaky`, `fixed`, `noisy`. Experiments are serialized through the engine queue. |
| GET | `/api/experiments?projectId=&scenario=&result=&status=` | List own experiments (most recent first). |
| GET | `/api/experiments/:id` | Full experiment: result, summary, reason, findings, violations, destinations, runs (with every captured request). |
| GET | `/api/experiments/:id/status` | Light payload for polling: `status`, `result`, `progress` (`currentRun`, `completedRuns`, `totalRuns`). |
| GET | `/api/experiments/:id/report.json` | Download the structured JSON report (completed experiments only). |
| GET | `/api/experiments/:id/report.pdf` | Download the branded PDF report (completed experiments only). |

Experiment lifecycle: `queued → running → completed | failed`.
`result` (on completion) is `PASS`, `FAIL` or `CANNOT DECIDE`.

### Finding object

```json
{
  "destination": "analytics.test",
  "path": "/collect",
  "method": "POST",
  "field": "value",
  "influence": "EMAIL",
  "approved": false,
  "kind": "suspected_representation_match",
  "correlation": "encoded",
  "note": "EMAIL-dependent request reached analytics.test, which is not an approved destination for EMAIL.",
  "evidence": {
    "baselineValue": "…",
    "comparisonValue": "…",
    "comparedRun": "B"
  }
}
```

`kind` is one of: `observed_dependency`, `suspected_representation_match`,
`expected_protocol_randomness`, `expected_protocol_behavior`,
`unexplained_variation`.

## Statistics & Lab metadata

| Method | Path | Description |
|---|---|---|
| GET | `/api/stats` | Own counts: projects, completed experiments, PASS/FAIL/CANNOT DECIDE, scenario/variant breakdown, recent activity. |
| GET | `/api/lab/scenarios` | All scenario metadata (explanations, flow diagram nodes/edges, components, synthetic inputs, run plans, destination policy, limitations, support status). |
| GET | `/api/lab/scenarios/:id` | Single scenario metadata (404 for unknown ids). |

## Controlled fixture application

Served under `/fixture` (loopback only; driven by the engine, also viewable
in a browser): `/fixture/signup`, `/fixture/password`, `/fixture/oauth`,
`/fixture/magic`, `/fixture/otp-email`, `/fixture/otp-sms`,
`/fixture/passkey`, `/fixture/sso`, `/fixture/inbox?mailbox=…`,
plus internal endpoints under `/fixture/api/...` and `/fixture/__inbox/...`.
The simulated providers (reachable through the network control as
`https://accounts.oauth-sim.test` and `https://sso.corpsim.test`) are proxied
to `/fixture/__idp__/...` and `/fixture/__sso__/...` and implement authorize /
consent / approve / token / userinfo with PKCE (S256) and state validation.
