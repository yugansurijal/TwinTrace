# TwinTrace demo scripts

## Script 1 — five-minute judge demo

Prerequisite: `npm run build` done, `npm start` running, a demo user registered,
one project created ("Signup flow audit").

1. **Landing page (30s).** Open the root URL. Point out the one-sentence pitch:
   "changing an input must change what leaves the browser — or it does not
   depend on that input." Emphasize the safety design: built-in fixtures only,
   everything local.

2. **Dashboard (30s).** Show the statistics (all real: projects, completed
   experiments, PASS/FAIL/CANNOT DECIDE donut, scenario breakdown). Every
   number on this page comes from experiments actually executed by this
   account.

3. **Run the leaky signup experiment (90s).** Projects → *Signup flow audit* →
   **New experiment** → scenario *Email + phone signup*, variant **Leaky** →
   **Run four-run experiment**. Watch the live progress (A1 → A2 → B → C; each
   run is a fresh browser context and finishes in about a second). The result
   page shows **FAIL**. Walk through:
   - the four-run comparison table (identical A1/A2 inputs, B changes email),
   - the finding "Suspected representation match — EMAIL influences
     analytics.test/collect (encoded)",
   - the evidence box with the actual captured values,
   - the destination breakdown classifying analytics.test as unapproved.

4. **Fixed + noisy (60s).** Run **Fixed** → PASS ("all input-dependent requests
   stayed in the approved policy — computed, not hardcoded"). Run **Noisy** →
   CANNOT DECIDE ("the random baseline differs between A1 and A2, so no change
   can be attributed — that honesty is the point").

5. **Evidence depth (45s).** On a result page, open the request timeline for
   run B and show one captured beacon request (method, URL, body, "fulfilled
   locally"). Everything on the page links back to a captured request.

6. **Reports (30s).** Open **Reports** → download the JSON (structured evidence)
   and the PDF (branded report with methodology, findings, violations and the
   limitations disclaimer).

7. **Safety close-out (15s).** Mention the Architecture Lab banner: simulated
   providers, test-only inbox, blocked unexpected destinations, loopback-only.

## Script 2 — password login vs OAuth vs magic link vs OTP

Goal: show that the same differential methodology reveals genuinely different
data-flow fingerprints per authentication mechanism.

Setup: one project, run these four experiments (each takes ~2s):
- **Email + password**, variant *fixed* → PASS
- **OAuth 2.0 / OIDC**, variant *leaky* → FAIL
- **Email magic link**, variant *fixed* → PASS
- **Email OTP**, variant *fixed* → PASS

Talking points while switching between the four result pages:

1. **Password login.** The only network fingerprint is the credential POST to
   the app's own API plus the welcome email to `mail.test`. Run C changes the
   *password* — and nothing leaves the app, which is exactly what you want:
   passwords must stay inside the application. Approved destination list for
   EMAIL is `mail.test`; PASSWORD is app-internal.

2. **OAuth (simulated).** Show the finding list: `state`, `code_challenge`,
   consent blob, authorization code, code verifier and tokens are all reported
   as **Expected protocol randomness** — different on every run, never a
   violation. The violation in the leaky variant is the *identity* beacon to
   analytics.test (encoded correlation). Two lessons: (a) protocol randomness
   must not be mistaken for a privacy violation, (b) identity leakage is caught
   even when encoded. Mention the label on the consent screen:
   **SIMULATED OAUTH PROVIDER — NOT GOOGLE** — real flow, local provider.

3. **Magic link.** The fingerprint is a delivery event to `mail.test` whose
   body embeds a one-time token, then a verification request whose query
   carries the token. The token differs per run → protocol randomness; the
   recipient email differs in run B → observed, approved dependency. Open the
   test inbox page to show where the "email" went (a local page — nothing was
   actually sent).

4. **Email OTP.** Same shape as magic link but with a six-digit code; the
   comparison engine classifies the code as protocol randomness in the verify
   request and the delivery text. The OTP code is never treated as leaked data
   because it only goes to the app and the approved provider.

5. **Optional passkey contrast.** Run **Passkey / WebAuthn** (fixed) → PASS.
   The capture contains registration + assertion ceremony requests to the app
   itself; challenges, credential IDs, client data JSON and signatures appear
   as expected protocol randomness. Private keys never appear in evidence
   because they never leave the virtual authenticator.

Close with: "Same four-run engine, per-scenario inputs, per-scenario approved
destinations, per-scenario protocol-randomness rules — that is the
Authentication Lab."
