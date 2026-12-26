import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import express from "express";
import { signValue, verifySignedValue, base64Url, hmacSign, now } from "../lib/util.js";
import { handleServerSignup } from "./serverFlow.js";

/**
 * The controlled fixture application.
 *
 * This is the ONLY application the experiment browser ever talks to. It is
 * served by the TwinTrace server on loopback and contains:
 *   - the controlled signup variants (leaky / fixed / noisy)
 *   - the Authentication Lab fixture pages (password, OAuth, magic link,
 *     email OTP, SMS OTP, passkey, enterprise SSO)
 *   - locally simulated identity providers (accounts.oauth-sim.test,
 *     sso.corpsim.test) that the network control proxies into
 *   - the test-only delivery inbox for magic links and OTP codes
 *
 * No request from these pages is ever meant to leave the machine.
 */

const FIXTURES_DIR = path.dirname(fileURLToPath(import.meta.url));
const PAGES_DIR = path.join(FIXTURES_DIR, "pages");
const ASSETS_DIR = path.join(FIXTURES_DIR, "assets");

const OTP_TTL_MS = 10 * 60 * 1000;

export function createFixtureRouter({ config }) {
  const router = express.Router();
  router.use(express.urlencoded({ extended: false }));

  // ---- in-memory synthetic state (single server, local testing only) ------
  const state = {
    magicTokens: new Map(), // token -> { email, expiresAt, used }
    otpCodes: new Map(), // key -> { code, expiresAt, attempts }
    inbox: new Map(), // mailbox -> [messages]
    passkeyChallenges: new Map(), // key -> challenge b64url
    passkeyCredentials: new Map() // username -> [{ id, type }]
  };

  const page = (name) => path.join(PAGES_DIR, name);
  const sendPage = (name) => (_req, res) => res.sendFile(page(name));

  router.get("/", sendPage("index.html"));
  router.get("/signup", sendPage("signup.html"));
  router.get("/password", sendPage("password.html"));
  router.get("/oauth", sendPage("oauth.html"));
  router.get("/oauth/callback", sendPage("oauth-callback.html"));
  router.get("/magic", sendPage("magic.html"));
  router.get("/magic/verify", sendPage("magic-verify.html"));
  router.get("/otp-email", sendPage("otp-email.html"));
  router.get("/otp-sms", sendPage("otp-sms.html"));
  router.get("/passkey", sendPage("passkey.html"));
  router.get("/sso", sendPage("sso.html"));
  router.get("/sso/callback", sendPage("sso-callback.html"));
  router.get("/inbox", sendPage("inbox.html"));
  router.get("/health", (_req, res) => res.json({ ok: true, fixture: true }));

  router.use("/assets", express.static(ASSETS_DIR, { fallthrough: false }));

  // ---- signup server-side sharing (instrumented test server) -------------
  router.post("/api/signup/server-flow", async (req, res) => {
    const { email, phone, variant } = req.body ?? {};
    if (typeof email !== "string" || !email.trim() || typeof phone !== "string" || !phone.trim()) {
      res.status(400).json({ ok: false, error: "Email and phone are required." });
      return;
    }
    const result = await handleServerSignup({
      email: email.trim(),
      phone: phone.trim(),
      variant: typeof variant === "string" ? variant : "fixed"
    });
    res.json(result);
  });

  // ---- password (email + password) ----------------------------------------
  router.post("/api/password/signup", (req, res) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== "string" || typeof password !== "string" || password.length < 8) {
      res.status(400).json({ ok: false, error: "Invalid synthetic credentials." });
      return;
    }
    // Answer with a fake success and store no account so reusing the same email
    // across A1/A2/C never collides or persists state.
    res.json({ ok: true, stateless: true, email, welcomeEmailQueued: true });
  });

  // ---- magic link ----------------------------------------------------------
  router.post("/api/magic/request", (req, res) => {
    const { email } = req.body ?? {};
    if (typeof email !== "string" || !email.includes("@")) {
      res.status(400).json({ ok: false, error: "Invalid synthetic email." });
      return;
    }
    const token = signValue({ email, kind: "magic" }, config.idpSigningSecret, OTP_TTL_MS);
    state.magicTokens.set(token, { email, expiresAt: now() + OTP_TTL_MS, used: false });
    // The token is returned so the page can hand the synthetic email to the
    // mock mail provider (mail.test). In production apps this hand-off is the
    // SMTP delivery call; here it is observable by the network control.
    res.json({ ok: true, token, tokenIssued: true, mailboxHint: "check the test inbox" });
  });

  router.post("/api/magic/verify", (req, res) => {
    const { token } = req.body ?? {};
    const record = typeof token === "string" ? state.magicTokens.get(token) : null;
    if (!record || record.used || record.expiresAt < now()) {
      res.status(400).json({ ok: false, error: "Invalid or expired magic link token." });
      return;
    }
    record.used = true;
    res.json({ ok: true, email: record.email });
  });

  // ---- OTP (email + SMS) ---------------------------------------------------
  function issueOtp(key) {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    state.otpCodes.set(key, { code, expiresAt: now() + OTP_TTL_MS, attempts: 0 });
    return code;
  }

  function verifyOtp(key, code) {
    const record = state.otpCodes.get(key);
    if (!record || record.expiresAt < now()) return { ok: false, error: "Code expired or not requested." };
    record.attempts += 1;
    if (record.attempts > 5) return { ok: false, error: "Too many attempts." };
    if (record.code !== String(code)) return { ok: false, error: "Invalid code." };
    state.otpCodes.delete(key);
    return { ok: true };
  }

  router.post("/api/otp/email/request", (req, res) => {
    const { email } = req.body ?? {};
    if (typeof email !== "string" || !email.includes("@")) {
      res.status(400).json({ ok: false, error: "Invalid synthetic email." });
      return;
    }
    issueOtp(`email:${email.toLowerCase()}`);
    const record = state.otpCodes.get(`email:${email.toLowerCase()}`);
    res.json({ ok: true, code: record.code, delivery: "mail.test", mailboxHint: "check the test inbox" });
  });

  router.post("/api/otp/email/verify", (req, res) => {
    const { email, code } = req.body ?? {};
    const result = verifyOtp(`email:${String(email ?? "").toLowerCase()}`, code);
    if (!result.ok) {
      res.status(400).json(result);
      return;
    }
    res.json({ ok: true, email });
  });

  router.post("/api/otp/sms/request", (req, res) => {
    const { phone } = req.body ?? {};
    if (typeof phone !== "string" || !/^\+\d{8,15}$/.test(phone)) {
      res.status(400).json({ ok: false, error: "Invalid synthetic phone number." });
      return;
    }
    issueOtp(`sms:${phone}`);
    const record = state.otpCodes.get(`sms:${phone}`);
    res.json({ ok: true, code: record.code, delivery: "sms.test", mailboxHint: "check the test inbox" });
  });

  router.post("/api/otp/sms/verify", (req, res) => {
    const { phone, code } = req.body ?? {};
    const result = verifyOtp(`sms:${phone}`, code);
    if (!result.ok) {
      res.status(400).json(result);
      return;
    }
    res.json({ ok: true, phone });
  });

  // ---- passkey (WebAuthn) --------------------------------------------------
  router.post("/api/passkey/register/options", (req, res) => {
    const { username } = req.body ?? {};
    if (typeof username !== "string" || !username.trim()) {
      res.status(400).json({ ok: false, error: "Username required." });
      return;
    }
    const challenge = base64Url(crypto.getRandomValues(new Uint8Array(32)));
    state.passkeyChallenges.set(`register:${username}`, challenge);
    res.json({
      ok: true,
      publicKey: {
        challenge,
        rp: { name: "TwinTrace Fixture App" },
        user: {
          id: base64Url(new TextEncoder().encode(username)),
          name: username,
          displayName: username
        },
        pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
        timeout: 20000,
        attestation: "none"
      }
    });
  });

  function decodeClientData(b64url) {
    try {
      return JSON.parse(Buffer.from(b64url, "base64url").toString("utf8"));
    } catch {
      return null;
    }
  }

  router.post("/api/passkey/register/verify", (req, res) => {
    const { username, credential } = req.body ?? {};
    const expected = state.passkeyChallenges.get(`register:${username}`);
    const clientData = credential ? decodeClientData(credential.response?.clientDataJSON) : null;
    if (!expected || !clientData || clientData.type !== "webauthn.create" || clientData.challenge !== expected) {
      res.status(400).json({ ok: false, error: "Challenge verification failed." });
      return;
    }
    const list = state.passkeyCredentials.get(username) ?? [];
    list.push({ id: credential.rawId, type: credential.type });
    state.passkeyCredentials.set(username, list);
    state.passkeyChallenges.delete(`register:${username}`);
    res.json({ ok: true, credentialCount: list.length });
  });

  router.post("/api/passkey/auth/options", (req, res) => {
    const { username } = req.body ?? {};
    const list = state.passkeyCredentials.get(username);
    if (!list || list.length === 0) {
      res.status(400).json({ ok: false, error: "No passkey registered for this username." });
      return;
    }
    const challenge = base64Url(crypto.getRandomValues(new Uint8Array(32)));
    state.passkeyChallenges.set(`auth:${username}`, challenge);
    res.json({
      ok: true,
      publicKey: {
        challenge,
        rpId: new URL(config.fixtureOrigin ?? "http://127.0.0.1").hostname,
        allowCredentials: list.map((cred) => ({ type: cred.type, id: cred.id })),
        userVerification: "preferred",
        timeout: 20000
      }
    });
  });

  router.post("/api/passkey/auth/verify", (req, res) => {
    const { username, credential } = req.body ?? {};
    const expected = state.passkeyChallenges.get(`auth:${username}`);
    const clientData = credential ? decodeClientData(credential.response?.clientDataJSON) : null;
    if (!expected || !clientData || clientData.type !== "webauthn.get" || clientData.challenge !== expected) {
      res.status(400).json({ ok: false, error: "Challenge verification failed." });
      return;
    }
    const list = state.passkeyCredentials.get(username) ?? [];
    if (!list.some((cred) => cred.id === credential.rawId)) {
      res.status(400).json({ ok: false, error: "Unknown credential." });
      return;
    }
    state.passkeyChallenges.delete(`auth:${username}`);
    res.json({ ok: true, username });
  });

  // ---- test-only delivery inbox -------------------------------------------
  router.post("/__inbox/deliver", (req, res) => {
    const message = req.body ?? {};
    const mailbox = typeof message.mailbox === "string" ? message.mailbox : "default";
    const list = state.inbox.get(mailbox) ?? [];
    list.push({ ...message, receivedAt: now() });
    state.inbox.set(mailbox, list.slice(-20));
    res.json({ ok: true });
  });

  router.get("/__inbox/:mailbox", (req, res) => {
    res.json({ ok: true, messages: state.inbox.get(req.params.mailbox) ?? [] });
  });

  // ---- simulated OAuth identity provider (accounts.oauth-sim.test) --------
  // Reached through the network control: the browser believes it talks to
  // https://accounts.oauth-sim.test; this router actually serves the request.
  const idp = express.Router();
  idp.use(express.urlencoded({ extended: false }));
  idp.use("/assets", express.static(ASSETS_DIR));

  const REGISTERED_CLIENT = {
    client_id: "twintrace-fixture-app",
    redirect_uris: [], // resolved from the running fixture origin at request time
    simulated_accounts: [
      { email: "sam.oak@oauth-sim.test", name: "Sam Oak", sub: "sim-1001" },
      { email: "maria.reed@oauth-sim.test", name: "Maria Reed", sub: "sim-1002" }
    ]
  };

  function simHost(req) {
    return req.headers["x-tt-sim-host"] || "accounts.oauth-sim.test";
  }

  idp.get("/authorize", (req, res) => {
    const {
      response_type: responseType,
      client_id: clientId,
      redirect_uri: redirectUri,
      scope = "openid email profile",
      state,
      code_challenge: challenge,
      code_challenge_method: challengeMethod,
      login_hint: loginHint
    } = req.query;

    if (responseType !== "code" || clientId !== REGISTERED_CLIENT.client_id || !redirectUri) {
      res.status(400).send("invalid authorization request");
      return;
    }
    if (redirectUri !== `${config.fixtureOrigin}/fixture/oauth/callback`) {
      res.status(400).send("redirect_uri not registered");
      return;
    }
    if (!state || !challenge || challengeMethod !== "S256") {
      res.status(400).send("state and PKCE S256 are required");
      return;
    }

    const reqToken = signValue(
      { clientId, redirectUri, scope, state, challenge, loginHint: loginHint ?? "" },
      config.idpSigningSecret,
      10 * 60 * 1000
    );
    res.redirect(302, `https://${simHost(req)}/consent?req=${encodeURIComponent(reqToken)}`);
  });

  idp.get("/consent", (req, res) => {
    const payload = verifySignedValue(String(req.query.req ?? ""), config.idpSigningSecret);
    if (!payload) {
      res.status(400).send("expired consent request");
      return;
    }
    const accounts = REGISTERED_CLIENT.simulated_accounts
      .map(
        (account) => `
        <button class="account ${account.email === payload.loginHint ? "selected" : ""}"
                data-email="${account.email}" data-name="${account.name}">
          <strong>${account.name}</strong><span>${account.email}</span>
        </button>`
      )
      .join("");
    res.type("html").send(`<!doctype html>
<html><head><meta charset="utf-8"><link rel="stylesheet" href="/assets/fixture.css">
<title>Simulated OAuth provider</title></head>
<body class="idp-body">
  <div class="idp-card">
    <div class="sim-banner">SIMULATED OAUTH PROVIDER — NOT GOOGLE</div>
    <h1>Choose an account to continue to TwinTrace Fixture</h1>
    <p class="idp-scope">Requested scopes: <code>${payload.scope}</code></p>
    <div class="accounts">${accounts}</div>
    <form id="consent-form" method="post" action="https://${simHost(req)}/approve">
      <input type="hidden" name="req" value="${req.query.req}">
      <input type="hidden" name="identity" value="">
      <button type="submit" class="primary" id="allow" disabled>Allow</button>
      <button type="submit" formaction="https://${simHost(req)}/deny" class="ghost" id="deny">Deny</button>
    </form>
    <p class="idp-note">This consent screen is generated locally by TwinTrace. Nothing is sent to Google.</p>
  </div>
  <script src="/assets/consent.js"></script>
</body></html>`);
  });

  idp.post("/approve", (req, res) => {
    const payload = verifySignedValue(String(req.body?.req ?? ""), config.idpSigningSecret);
    const identity = String(req.body?.identity ?? "");
    const account = REGISTERED_CLIENT.simulated_accounts.find((a) => a.email === identity);
    if (!payload || !account) {
      res.status(400).send("invalid consent submission");
      return;
    }
    const code = signValue(
      {
        kind: "code",
        clientId: payload.clientId,
        redirectUri: payload.redirectUri,
        scope: payload.scope,
        challenge: payload.challenge,
        identity: account.email,
        sub: account.sub,
        name: account.name
      },
      config.idpSigningSecret,
      2 * 60 * 1000
    );
    const redirect = new URL(payload.redirectUri);
    redirect.searchParams.set("code", code);
    redirect.searchParams.set("state", payload.state);
    res.redirect(302, redirect.toString());
  });

  idp.post("/deny", (_req, res) => {
    res.status(200).send("access denied by user");
  });

  idp.post("/token", (req, res) => {
    const {
      grant_type: grantType,
      code,
      redirect_uri: redirectUri,
      client_id: clientId,
      code_verifier: verifier
    } = req.body ?? {};
    const payload = verifySignedValue(String(code ?? ""), config.idpSigningSecret);
    if (
      grantType !== "authorization_code" ||
      !payload ||
      payload.kind !== "code" ||
      clientId !== REGISTERED_CLIENT.client_id ||
      redirectUri !== payload.redirectUri
    ) {
      res.status(400).json({ error: "invalid_grant" });
      return;
    }
    // PKCE (S256): BASE64URL(SHA256(verifier)) must equal the stored challenge.
    const digest = createSha256Base64Url(String(verifier ?? ""));
    if (!verifier || digest !== payload.challenge) {
      res.status(400).json({ error: "invalid_grant", error_description: "PKCE verification failed" });
      return;
    }
    const header = base64Url(JSON.stringify({ alg: "HS256", typ: "JWT", sim: true }));
    const body = base64Url(
      JSON.stringify({
        iss: "https://accounts.oauth-sim.test",
        sub: payload.sub,
        email: payload.identity,
        name: payload.name,
        aud: clientId,
        iat: Math.floor(now() / 1000),
        exp: Math.floor(now() / 1000) + 300,
        sim: true
      })
    );
    const signature = hmacSign(`${header}.${body}`, config.idpSigningSecret);
    res.json({
      access_token: signValue({ kind: "access", sub: payload.sub, scope: payload.scope }, config.idpSigningSecret, 5 * 60 * 1000),
      id_token: `${header}.${body}.${signature}`,
      token_type: "Bearer",
      expires_in: 300,
      scope: payload.scope
    });
  });

  idp.get("/userinfo", (req, res) => {
    const authorization = String(req.headers.authorization ?? "");
    const payload = verifySignedValue(authorization.replace(/^Bearer\s+/i, ""), config.idpSigningSecret);
    if (!payload || payload.kind !== "access") {
      res.status(401).json({ error: "invalid_token" });
      return;
    }
    const account = REGISTERED_CLIENT.simulated_accounts.find((a) => a.sub === payload.sub);
    res.json({
      sub: payload.sub,
      email: account?.email ?? "unknown@oauth-sim.test",
      name: account?.name ?? "Simulated User",
      email_verified: true
    });
  });

  idp.get("/.well-known/openid-configuration", (req, res) => {
    const host = simHost(req);
    res.json({
      issuer: `https://${host}`,
      authorization_endpoint: `https://${host}/authorize`,
      token_endpoint: `https://${host}/token`,
      userinfo_endpoint: `https://${host}/userinfo`,
      code_challenge_methods_supported: ["S256"],
      simulated: true,
      disclaimer: "SIMULATED OAUTH PROVIDER - NOT GOOGLE"
    });
  });

  // ---- simulated enterprise SSO provider (sso.corpsim.test) ---------------
  const sso = express.Router();
  sso.use(express.urlencoded({ extended: false }));
  sso.use("/assets", express.static(ASSETS_DIR));

  const EMPLOYEES = [REGISTERED_EMPLOYEE_A(), REGISTERED_EMPLOYEE_B()];

  function REGISTERED_EMPLOYEE_A() {
    return {
      employeeId: "E-100241",
      password: "corp-pass-A",
      name: "Alex Taylor",
      email: "alex.taylor@corpsim.test",
      department: "Engineering",
      sub: "corp-1001"
    };
  }
  function REGISTERED_EMPLOYEE_B() {
    return {
      employeeId: "E-100387",
      password: "corp-pass-B",
      name: "Maria Reed",
      email: "maria.reed@corpsim.test",
      department: "Finance",
      sub: "corp-1002"
    };
  }

  sso.get("/authorize", (req, res) => {
    const { response_type: responseType, client_id: clientId, redirect_uri: redirectUri, scope = "profile", state } = req.query;
    if (responseType !== "code" || clientId !== REGISTERED_CLIENT.client_id || !redirectUri || !state) {
      res.status(400).send("invalid authorization request");
      return;
    }
    const reqToken = signValue({ clientId, redirectUri, scope, state }, config.idpSigningSecret, 10 * 60 * 1000);
    res.redirect(302, `https://${req.headers["x-tt-sim-host"] || "sso.corpsim.test"}/login?req=${encodeURIComponent(reqToken)}`);
  });

  sso.get("/login", (req, res) => {
    const payload = verifySignedValue(String(req.query.req ?? ""), config.idpSigningSecret);
    if (!payload) {
      res.status(400).send("expired sso request");
      return;
    }
    res.type("html").send(`<!doctype html>
<html><head><meta charset="utf-8"><link rel="stylesheet" href="/assets/fixture.css">
<title>CorpSim SSO</title></head>
<body class="idp-body">
  <div class="idp-card">
    <div class="sim-banner">SIMULATED ENTERPRISE IDP — NOT A REAL COMPANY</div>
    <h1>Sign in to CorpSim</h1>
    <form method="post" action="https://${req.headers["x-tt-sim-host"] || "sso.corpsim.test"}/authenticate">
      <input type="hidden" name="req" value="${req.query.req}">
      <label>Employee ID <input name="employeeId" autocomplete="off"></label>
      <label>Password <input name="password" type="password" autocomplete="off"></label>
      <button type="submit" class="primary">Sign in</button>
    </form>
    <p class="idp-note">Synthetic corporate directory. Credentials are generated test values.</p>
  </div>
</body></html>`);
  });

  sso.post("/authenticate", (req, res) => {
    const payload = verifySignedValue(String(req.body?.req ?? ""), config.idpSigningSecret);
    const employee = EMPLOYEES.find(
      (e) => e.employeeId === req.body?.employeeId && e.password === req.body?.password
    );
    if (!payload || !employee) {
      res.status(401).send("invalid employee credentials");
      return;
    }
    const consentToken = signValue(
      { ...payload, employeeId: employee.employeeId, sub: employee.sub },
      config.idpSigningSecret,
      5 * 60 * 1000
    );
    res.redirect(302, `https://${req.headers["x-tt-sim-host"] || "sso.corpsim.test"}/consent?req=${encodeURIComponent(consentToken)}`);
  });

  sso.get("/consent", (req, res) => {
    const payload = verifySignedValue(String(req.query.req ?? ""), config.idpSigningSecret);
    if (!payload) {
      res.status(400).send("expired consent request");
      return;
    }
    const attributes = payload.scope.includes("department")
      ? "<tr><td>department</td><td>released</td></tr><tr><td>email</td><td>released</td></tr>"
      : "<tr><td>email</td><td>released</td></tr><tr><td>department</td><td>NOT released</td></tr>";
    res.type("html").send(`<!doctype html>
<html><head><meta charset="utf-8"><link rel="stylesheet" href="/assets/fixture.css">
<title>CorpSim consent</title></head>
<body class="idp-body">
  <div class="idp-card">
    <div class="sim-banner">SIMULATED ENTERPRISE IDP — NOT A REAL COMPANY</div>
    <h1>Attribute release consent</h1>
    <p>TwinTrace Fixture requests access to:</p>
    <table class="attr-table"><tr><th>Attribute</th><th>Status</th></tr>${attributes}</table>
    <form method="post" action="https://${req.headers["x-tt-sim-host"] || "sso.corpsim.test"}/issue">
      <input type="hidden" name="req" value="${req.query.req}">
      <button type="submit" class="primary">Continue</button>
    </form>
  </div>
</body></html>`);
  });

  sso.post("/issue", (req, res) => {
    const payload = verifySignedValue(String(req.body?.req ?? ""), config.idpSigningSecret);
    if (!payload) {
      res.status(400).send("expired consent request");
      return;
    }
    const employee = EMPLOYEES.find((e) => e.sub === payload.sub);
    const code = signValue(
      { kind: "sso-code", clientId: payload.clientId, redirectUri: payload.redirectUri, scope: payload.scope, employeeId: employee.employeeId, sub: employee.sub },
      config.idpSigningSecret,
      2 * 60 * 1000
    );
    const redirect = new URL(payload.redirectUri);
    redirect.searchParams.set("code", code);
    redirect.searchParams.set("state", payload.state);
    res.redirect(302, redirect.toString());
  });

  sso.post("/token", (req, res) => {
    const { grant_type: grantType, code, redirect_uri: redirectUri, client_id: clientId } = req.body ?? {};
    const payload = verifySignedValue(String(code ?? ""), config.idpSigningSecret);
    if (grantType !== "authorization_code" || !payload || payload.kind !== "sso-code" || redirectUri !== payload.redirectUri || clientId !== REGISTERED_CLIENT.client_id) {
      res.status(400).json({ error: "invalid_grant" });
      return;
    }
    res.json({
      access_token: signValue({ kind: "sso-access", sub: payload.sub, scope: payload.scope }, config.idpSigningSecret, 5 * 60 * 1000),
      token_type: "Bearer",
      expires_in: 300,
      scope: payload.scope,
      simulated: true
    });
  });

  sso.get("/userinfo", (req, res) => {
    const authorization = String(req.headers.authorization ?? "");
    const payload = verifySignedValue(authorization.replace(/^Bearer\s+/i, ""), config.idpSigningSecret);
    if (!payload || payload.kind !== "sso-access") {
      res.status(401).json({ error: "invalid_token" });
      return;
    }
    const employee = EMPLOYEES.find((e) => e.sub === payload.sub);
    const claims = { sub: payload.sub, employee_id: employee.employeeId, email: employee.email, name: employee.name };
    if (payload.scope.includes("department")) claims.department = employee.department;
    res.json(claims);
  });

  router.use("/__idp__", idp);
  router.use("/__sso__", sso);

  // 404 for anything else inside /fixture
  router.use((_req, res) => {
    res.status(404).json({ ok: false, error: "Unknown fixture route." });
  });

  return { router, state };
}

function createSha256Base64Url(value) {
  return createHash("sha256").update(value).digest("base64url");
}
