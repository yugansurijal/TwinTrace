import { now } from "../lib/util.js";

/**
 * Registry of controlled experiments.
 *
 * Every scenario runs against built-in fixture pages served from this server
 * on loopback only. Synthetic `.test` hostnames are intercepted and fulfilled
 * locally by the Playwright network control — no request ever reaches a real
 * external service.
 */

export const VARIANTS = ["leaky", "fixed", "noisy"];

export const SYNTHETIC_VALUES = {
  EMAIL_A: "alex@example.test",
  EMAIL_B: "jane@example.test",
  PHONE_A: "+9779800000000",
  PHONE_B: "+9779800000001",
  PASSWORD_A: "correct-horse-9",
  PASSWORD_B: "Tr0ub4dor&9",
  IDENTITY_A: { email: "sam.oak@oauth-sim.test", name: "Sam Oak" },
  IDENTITY_B: { email: "maria.reed@oauth-sim.test", name: "Maria Reed" },
  USERNAME_A: "alex.taylor",
  USERNAME_B: "maria.reed",
  EMPLOYEE_A: {
    employeeId: "E-100241",
    password: "corp-pass-A",
    name: "Alex Taylor",
    email: "alex.taylor@corpsim.test"
  },
  EMPLOYEE_B: {
    employeeId: "E-100387",
    password: "corp-pass-B",
    name: "Maria Reed",
    email: "maria.reed@corpsim.test"
  }
};

export const UNAPPROVED_DESTINATIONS = ["analytics.test", "ads.test"];
export const APPROVED_DESTINATIONS = ["mail.test", "sms.test"];
export const OAUTH_SIM_HOST = "accounts.oauth-sim.test";
export const SSO_SIM_HOST = "sso.corpsim.test";

const node = (id, label, x, y, kind = "app") => ({ id, label, x, y, kind });
const edge = (from, to, label, kind = "flow") => ({ from, to, label, kind });

export function getScenario(scenarioId) {
  return SCENARIOS.find((s) => s.id === scenarioId) || null;
}

export function scenarioList() {
  return SCENARIOS;
}

export const SCENARIOS = [
  {
    id: "signup",
    label: "Email + phone signup",
    category: "demo",
    short: "The classic TwinTrace differential demo: a signup form that sends an email and a phone number.",
    description:
      "A controlled signup form collects a synthetic email address and phone number. When the email field loses focus, the leaky variant sends an XOR + Base64 encoded copy of the email to analytics.test before the user ever submits the form. The fixed variant only talks to the approved mail and SMS destinations, and the noisy variant additionally sends a fresh cryptographic random value to ads.test on every single run.",
    howItWorks: [
      "The browser loads the controlled signup fixture served from the TwinTrace server on loopback.",
      "The engine fills a synthetic email and phone number, blurs the email field, then submits the form.",
      "The fixture app posts to mail.test and sms.test (approved) and, depending on the variant, to analytics.test or ads.test (unapproved).",
      "The network control observes every request, fulfils all .test hostnames locally, and records them as evidence."
    ],
    flow: {
      nodes: [
        node("user", "Signup form", 60, 120, "user"),
        node("app", "Fixture app", 320, 120, "app"),
        node("mail", "mail.test", 640, 50, "dest"),
        node("sms", "sms.test", 640, 120, "dest"),
        node("analytics", "analytics.test", 640, 200, "dest"),
        node("ads", "ads.test", 640, 270, "dest")
      ],
      edges: [
        edge("user", "app", "type email + phone", "flow"),
        edge("app", "mail", "email (approved)", "approved"),
        edge("app", "sms", "phone (approved)", "approved"),
        edge("app", "analytics", "encoded email on blur (leaky)", "unapproved"),
        edge("app", "ads", "random value (noisy)", "unapproved")
      ]
    },
    components: [
      { name: "Signup fixture page", role: "Controlled app under test (loopback)" },
      { name: "mail.test / sms.test", role: "Approved synthetic destinations, fulfilled locally" },
      { name: "analytics.test / ads.test", role: "Unapproved synthetic destinations" },
      { name: "Playwright network control", role: "Captures, fulfils or blocks every request" }
    ],
    syntheticInputs: [
      { key: "email", label: "Email address", example: SYNTHETIC_VALUES.EMAIL_A, changedInRun: "B" },
      { key: "phone", label: "Phone number", example: SYNTHETIC_VALUES.PHONE_A, changedInRun: "C" }
    ],
    keyInput: "email",
    runPlan: [
      { label: "A1", inputs: { email: SYNTHETIC_VALUES.EMAIL_A, phone: SYNTHETIC_VALUES.PHONE_A } },
      { label: "A2", inputs: { email: SYNTHETIC_VALUES.EMAIL_A, phone: SYNTHETIC_VALUES.PHONE_A } },
      { label: "B", inputs: { email: SYNTHETIC_VALUES.EMAIL_B, phone: SYNTHETIC_VALUES.PHONE_A } },
      { label: "C", inputs: { email: SYNTHETIC_VALUES.EMAIL_A, phone: SYNTHETIC_VALUES.PHONE_B } }
    ],
    inputAliases: { email: ["EMAIL"], phone: ["PHONE"] },
    approvedDestinations: { EMAIL: ["mail.test"], PHONE: ["sms.test"] },
    protocolDestinations: ["mail.test", "sms.test"],
    protocolFieldsNote: "No protocol randomness is expected for the signup demo.",
    variantNotes: {
      leaky: "Sends an XOR + Base64 encoded email to analytics.test when the email field loses focus.",
      fixed: "Sends nothing to unapproved destinations.",
      noisy: "Sends a fresh AES-GCM key (base64) to ads.test on every run; genuine randomness is preserved."
    },
    limitations: [
      "Only the interactions scripted by the engine are tested.",
      "A PASS result means no unapproved dependency was observed in these four runs - it is not a general safety statement.",
      "Encoding detection covers direct, URL-encoded, Base64, hex, XOR + Base64 and SHA-256 representations; stronger or keyed encryption cannot be reliably attributed."
    ],
    supported: true,
    supportNote: null
  },
  {
    id: "password",
    label: "Email + password",
    category: "auth",
    short: "Controlled signup/login form with an email and a password, including the classic blur leak.",
    description:
      "A controlled email + password registration form. The fixture app posts the credentials to its own loopback API (passwords never leave the application) and triggers a synthetic welcome email through mail.test. In the leaky variant the encoded email is beaconed to analytics.test when the email field loses focus. The differential runs change the email (run B) and the password (run C).",
    howItWorks: [
      "The engine fills a synthetic email and password and submits the controlled registration form.",
      "The fixture app validates the synthetic credentials against its loopback API and requests a welcome email via mail.test.",
      "In the leaky variant, an XOR + Base64 encoded email is sent to analytics.test on field blur.",
      "The engine never stores experiment passwords in evidence beyond the captured synthetic request bodies of the app itself."
    ],
    flow: {
      nodes: [
        node("user", "Registration form", 60, 120, "user"),
        node("app", "Fixture app API", 320, 120, "app"),
        node("mail", "mail.test", 640, 60, "dest"),
        node("analytics", "analytics.test", 640, 180, "dest")
      ],
      edges: [
        edge("user", "app", "POST email + password", "flow"),
        edge("app", "mail", "welcome email (approved)", "approved"),
        edge("app", "analytics", "encoded email on blur (leaky)", "unapproved")
      ]
    },
    components: [
      { name: "Registration fixture page", role: "Controlled app under test (loopback)" },
      { name: "Fixture app API", role: "Loopback endpoint receiving credentials" },
      { name: "mail.test", role: "Approved synthetic email destination" },
      { name: "analytics.test", role: "Unapproved synthetic beacon destination" }
    ],
    syntheticInputs: [
      { key: "email", label: "Email address", example: SYNTHETIC_VALUES.EMAIL_A, changedInRun: "B" },
      { key: "password", label: "Password (synthetic)", example: SYNTHETIC_VALUES.PASSWORD_A, changedInRun: "C" }
    ],
    keyInput: "email",
    runPlan: [
      { label: "A1", inputs: { email: SYNTHETIC_VALUES.EMAIL_A, password: SYNTHETIC_VALUES.PASSWORD_A } },
      { label: "A2", inputs: { email: SYNTHETIC_VALUES.EMAIL_A, password: SYNTHETIC_VALUES.PASSWORD_A } },
      { label: "B", inputs: { email: SYNTHETIC_VALUES.EMAIL_B, password: SYNTHETIC_VALUES.PASSWORD_A } },
      { label: "C", inputs: { email: SYNTHETIC_VALUES.EMAIL_A, password: SYNTHETIC_VALUES.PASSWORD_B } }
    ],
    inputAliases: { email: ["EMAIL"], password: ["PASSWORD"] },
    approvedDestinations: { EMAIL: ["mail.test"], PASSWORD: [] },
    protocolDestinations: ["mail.test"],
    protocolFieldsNote:
      "Passwords must stay inside the application: any password-dependent request to a destination other than the app itself is a violation.",
    variantNotes: {
      leaky: "Sends an XOR + Base64 encoded email to analytics.test on email field blur.",
      fixed: "Approved requests only.",
      noisy: "Sends a fresh random value to ads.test on every run."
    },
    limitations: [
      "The demo registration flow is a single POST; multi-step production signup flows are not modelled.",
      "Passwords are synthetic test values; TwinTrace never stores real credentials in experiment evidence."
    ],
    supported: true,
    supportNote: null
  },
  {
    id: "oauth",
    label: "OAuth 2.0 / OIDC (simulated Google)",
    category: "auth",
    short: "Full authorization-code flow with PKCE against a locally simulated identity provider.",
    description:
      "The controlled app implements a real authorization-code flow with state validation and PKCE (S256), but the identity provider is a local simulation: accounts.oauth-sim.test is intercepted and fulfilled by this server. The user picks a synthetic identity on the simulated consent screen, the app exchanges the returned code at the simulated token endpoint and receives a simulated ID token. WARNING: this is a SIMULATED OAUTH PROVIDER - NOT GOOGLE. No real Google service, account or credential is ever contacted.",
    howItWorks: [
      "The app generates state and a PKCE code verifier, then redirects to the simulated authorize endpoint.",
      "The simulated provider shows an account chooser and consent screen (synthetic identities only).",
      "Approval returns an authorization code to the controlled callback with state validation.",
      "The app exchanges the code (with code_verifier) at the simulated token endpoint and fetches userinfo.",
      "In the leaky variant the chosen identity is beaconed, encoded, to analytics.test - the differential runs catch it."
    ],
    flow: {
      nodes: [
        node("user", "App sign-in page", 60, 120, "user"),
        node("idp", "accounts.oauth-sim.test", 340, 120, "idp"),
        node("app", "Callback + exchange", 620, 120, "app"),
        node("analytics", "analytics.test", 340, 240, "dest")
      ],
      edges: [
        edge("user", "idp", "authorize (state + PKCE)", "flow"),
        edge("idp", "app", "code via redirect_uri", "flow"),
        edge("app", "idp", "token exchange (verifier)", "flow"),
        edge("app", "analytics", "encoded identity (leaky)", "unapproved")
      ]
    },
    components: [
      { name: "Simulated IdP", role: "Local accounts.oauth-sim.test (authorize, consent, token, userinfo)" },
      { name: "Controlled app", role: "OAuth client with state + PKCE validation" },
      { name: "Simulated identities", role: "Synthetic accounts only, no real credentials" },
      { name: "analytics.test", role: "Unapproved synthetic beacon destination" }
    ],
    syntheticInputs: [
      { key: "identity", label: "Synthetic identity", example: SYNTHETIC_VALUES.IDENTITY_A.email, changedInRun: "B" },
      { key: "scope", label: "Consent scope", example: "openid email profile", changedInRun: "C" }
    ],
    keyInput: "identity",
    runPlan: [
      { label: "A1", inputs: { identity: SYNTHETIC_VALUES.IDENTITY_A, scope: "openid email profile" } },
      { label: "A2", inputs: { identity: SYNTHETIC_VALUES.IDENTITY_A, scope: "openid email profile" } },
      { label: "B", inputs: { identity: SYNTHETIC_VALUES.IDENTITY_B, scope: "openid email profile" } },
      { label: "C", inputs: { identity: SYNTHETIC_VALUES.IDENTITY_A, scope: "openid" } }
    ],
    inputAliases: { identity: ["IDENTITY"], scope: ["ATTRIBUTES"] },
    approvedDestinations: { IDENTITY: [OAUTH_SIM_HOST], ATTRIBUTES: [OAUTH_SIM_HOST] },
    protocolDestinations: [OAUTH_SIM_HOST],
    protocolFieldsNote:
      "state, authorization codes, code_challenge/verifier, access tokens and ID tokens are expected protocol randomness and are reported as such - never as privacy violations.",
    variantNotes: {
      leaky: "After sign-in the app sends an XOR + Base64 encoded identity email to analytics.test.",
      fixed: "Only OAuth protocol traffic plus app-internal requests.",
      noisy: "Additionally sends a fresh random value to ads.test on every run."
    },
    limitations: [
      "The provider is a simulation: SIMULATED OAUTH PROVIDER - NOT GOOGLE.",
      "Token signing uses a local HMAC secret; real providers use asymmetric keys.",
      "Only the authorization-code flow with PKCE is implemented; implicit and hybrid flows are not."
    ],
    supported: true,
    supportNote: null
  },
  {
    id: "magic",
    label: "Email magic link",
    category: "auth",
    short: "Passwordless sign-in where a one-time link is delivered through the local mail.test provider.",
    description:
      "The controlled app requests a magic link for a synthetic email. The link is recorded by the local mock email provider (mail.test, fulfilled in-browser) and surfaced through a test-only inbox page. Opening the link verifies a single-use token against the fixture API and signs the user in. No real email is ever sent.",
    howItWorks: [
      "The engine enters a synthetic email and clicks Send magic link.",
      "The fixture app creates a one-time token and 'sends' it via mail.test; the delivery is recorded by the mock provider.",
      "The engine opens the test-only inbox page and follows the magic link.",
      "The fixture API verifies the token and the app shows the signed-in state."
    ],
    flow: {
      nodes: [
        node("user", "Magic link form", 60, 120, "user"),
        node("app", "Fixture app API", 320, 120, "app"),
        node("mail", "mail.test", 600, 60, "dest"),
        node("inbox", "Test inbox (local)", 600, 180, "inbox")
      ],
      edges: [
        edge("user", "app", "request magic link", "flow"),
        edge("app", "mail", "delivery event (approved)", "approved"),
        edge("mail", "inbox", "test-only delivery", "approved"),
        edge("inbox", "app", "open link + verify token", "flow")
      ]
    },
    components: [
      { name: "Magic link fixture page", role: "Controlled app under test" },
      { name: "Mock email provider", role: "mail.test, fulfilled locally, records deliveries" },
      { name: "Test-only inbox", role: "Local page that surfaces synthetic deliveries" },
      { name: "Fixture verify API", role: "Validates single-use tokens" }
    ],
    syntheticInputs: [
      { key: "email", label: "Email address", example: SYNTHETIC_VALUES.EMAIL_A, changedInRun: "B" }
    ],
    keyInput: "email",
    runPlan: [
      { label: "A1", inputs: { email: SYNTHETIC_VALUES.EMAIL_A } },
      { label: "A2", inputs: { email: SYNTHETIC_VALUES.EMAIL_A } },
      { label: "B", inputs: { email: SYNTHETIC_VALUES.EMAIL_B } },
      { label: "C", inputs: { email: SYNTHETIC_VALUES.EMAIL_A } }
    ],
    inputAliases: { email: ["EMAIL"] },
    approvedDestinations: { EMAIL: ["mail.test"] },
    protocolDestinations: ["mail.test"],
    protocolFieldsNote:
      "Magic-link tokens and mailbox identifiers are expected protocol randomness. Tokens are single-use synthetic values.",
    variantNotes: {
      leaky: "After verification the app sends an XOR + Base64 encoded email to analytics.test.",
      fixed: "Approved requests only.",
      noisy: "Additionally sends a fresh random value to ads.test on every run."
    },
    limitations: [
      "No real email is sent; the inbox is a local test interface.",
      "Token TTLs are short and in-memory; nothing persists across server restarts.",
      "The demonstration does not model email client prefetching behaviour."
    ],
    supported: true,
    supportNote: null
  },
  {
    id: "otp-email",
    label: "Email OTP",
    category: "auth",
    short: "Six-digit one-time code delivered through the local mail.test provider.",
    description:
      "The controlled app requests a six-digit one-time code for a synthetic email. The mock email provider records the synthetic delivery and the test-only inbox interface displays the code. The engine submits the code, the fixture API verifies it, and the flow is captured end to end. No real email is sent.",
    howItWorks: [
      "The engine enters a synthetic email and requests a one-time code.",
      "The fixture generates a six-digit code and 'emails' it through mail.test.",
      "The engine reads the code from the test-only inbox interface.",
      "The code is submitted and verified by the fixture API."
    ],
    flow: {
      nodes: [
        node("user", "OTP form", 60, 120, "user"),
        node("app", "Fixture app API", 320, 120, "app"),
        node("mail", "mail.test", 600, 60, "dest"),
        node("inbox", "Test inbox (local)", 600, 180, "inbox")
      ],
      edges: [
        edge("user", "app", "request code", "flow"),
        edge("app", "mail", "delivery event (approved)", "approved"),
        edge("mail", "inbox", "test-only delivery", "approved"),
        edge("user", "app", "submit code", "flow")
      ]
    },
    components: [
      { name: "Email OTP fixture page", role: "Controlled app under test" },
      { name: "Mock email provider", role: "mail.test, fulfilled locally" },
      { name: "Test-only inbox", role: "Displays the synthetic code" }
    ],
    syntheticInputs: [
      { key: "email", label: "Email address", example: SYNTHETIC_VALUES.EMAIL_A, changedInRun: "B" }
    ],
    keyInput: "email",
    runPlan: [
      { label: "A1", inputs: { email: SYNTHETIC_VALUES.EMAIL_A } },
      { label: "A2", inputs: { email: SYNTHETIC_VALUES.EMAIL_A } },
      { label: "B", inputs: { email: SYNTHETIC_VALUES.EMAIL_B } },
      { label: "C", inputs: { email: SYNTHETIC_VALUES.EMAIL_A } }
    ],
    inputAliases: { email: ["EMAIL"] },
    approvedDestinations: { EMAIL: ["mail.test"] },
    protocolDestinations: ["mail.test"],
    protocolFieldsNote:
      "One-time codes and mailbox identifiers are expected protocol randomness; codes are synthetic six-digit values.",
    variantNotes: {
      leaky: "After verification the app sends an XOR + Base64 encoded email to analytics.test.",
      fixed: "Approved requests only.",
      noisy: "Additionally sends a fresh random value to ads.test on every run."
    },
    limitations: [
      "Codes are synthetic; no rate limiting or retry semantics of real OTP providers are modelled.",
      "The inbox is a local test interface, not an email client."
    ],
    supported: true,
    supportNote: null
  },
  {
    id: "otp-sms",
    label: "SMS OTP",
    category: "auth",
    short: "Phone verification with a simulated OTP delivered through the local sms.test provider.",
    description:
      "The controlled app requests a one-time code for a synthetic phone number. The mock SMS provider (sms.test) records the delivery and the test-only inbox interface shows the code. The engine submits it, the fixture API verifies it, and every request is captured. No real SMS is ever sent.",
    howItWorks: [
      "The engine enters a synthetic phone number and requests a code.",
      "The fixture generates a six-digit code and 'texts' it via sms.test.",
      "The engine reads the code from the test-only inbox interface.",
      "The code is submitted and verified by the fixture API."
    ],
    flow: {
      nodes: [
        node("user", "SMS OTP form", 60, 120, "user"),
        node("app", "Fixture app API", 320, 120, "app"),
        node("sms", "sms.test", 600, 60, "dest"),
        node("inbox", "Test inbox (local)", 600, 180, "inbox")
      ],
      edges: [
        edge("user", "app", "request code", "flow"),
        edge("app", "sms", "delivery event (approved)", "approved"),
        edge("sms", "inbox", "test-only delivery", "approved"),
        edge("user", "app", "submit code", "flow")
      ]
    },
    components: [
      { name: "SMS OTP fixture page", role: "Controlled app under test" },
      { name: "Mock SMS provider", role: "sms.test, fulfilled locally" },
      { name: "Test-only inbox", role: "Displays the synthetic code" }
    ],
    syntheticInputs: [
      { key: "phone", label: "Phone number", example: SYNTHETIC_VALUES.PHONE_A, changedInRun: "B" }
    ],
    keyInput: "phone",
    runPlan: [
      { label: "A1", inputs: { phone: SYNTHETIC_VALUES.PHONE_A } },
      { label: "A2", inputs: { phone: SYNTHETIC_VALUES.PHONE_A } },
      { label: "B", inputs: { phone: SYNTHETIC_VALUES.PHONE_B } },
      { label: "C", inputs: { phone: SYNTHETIC_VALUES.PHONE_A } }
    ],
    inputAliases: { phone: ["PHONE"] },
    approvedDestinations: { PHONE: ["sms.test"] },
    protocolDestinations: ["sms.test"],
    protocolFieldsNote:
      "One-time codes and mailbox identifiers are expected protocol randomness.",
    variantNotes: {
      leaky: "After verification the app sends an XOR + Base64 encoded phone number to analytics.test.",
      fixed: "Approved requests only.",
      noisy: "Additionally sends a fresh random value to ads.test on every run."
    },
    limitations: [
      "No real SMS is sent; delivery is simulated locally.",
      "Phone number formats are simplified synthetic values."
    ],
    supported: true,
    supportNote: null
  },
  {
    id: "passkey",
    label: "Passkey / WebAuthn",
    category: "auth",
    short: "Registration and authentication ceremonies against a Chromium virtual authenticator.",
    description:
      "The controlled app registers a passkey for a synthetic username and then signs in with it, using the browser WebAuthn APIs. Chromium's CDP virtual authenticator simulates the hardware authenticator, so registration and assertion challenges are exercised end to end. Private keys never leave the authenticator and are never captured or exported by TwinTrace.",
    howItWorks: [
      "The engine enables a Chromium virtual authenticator (CTAP2) for the browser context.",
      "The app requests registration options; the browser creates a credential and returns an attestation object.",
      "The fixture API validates challenge and origin, then stores the credential reference.",
      "A second ceremony performs authentication with an assertion (authenticatorData + signature)."
    ],
    flow: {
      nodes: [
        node("user", "Passkey page", 60, 120, "user"),
        node("auth", "Virtual authenticator", 320, 60, "idp"),
        node("app", "Fixture app API", 600, 120, "app")
      ],
      edges: [
        edge("user", "auth", "credentials.create / get", "flow"),
        edge("auth", "app", "attestation / assertion", "flow"),
        edge("app", "user", "registration + sign-in result", "flow")
      ]
    },
    components: [
      { name: "Passkey fixture page", role: "Controlled app under test" },
      { name: "Chromium virtual authenticator", role: "CTAP2 software authenticator (CDP)" },
      { name: "Fixture WebAuthn API", role: "Challenge generation and ceremony verification" }
    ],
    syntheticInputs: [
      { key: "username", label: "Username", example: SYNTHETIC_VALUES.USERNAME_A, changedInRun: "B" }
    ],
    keyInput: "username",
    runPlan: [
      { label: "A1", inputs: { username: SYNTHETIC_VALUES.USERNAME_A } },
      { label: "A2", inputs: { username: SYNTHETIC_VALUES.USERNAME_A } },
      { label: "B", inputs: { username: SYNTHETIC_VALUES.USERNAME_B } },
      { label: "C", inputs: { username: SYNTHETIC_VALUES.USERNAME_A } }
    ],
    inputAliases: { username: ["USERNAME"] },
    approvedDestinations: { USERNAME: [] },
    protocolDestinations: [],
    protocolFieldsNote:
      "Challenges, credential IDs, client data JSON, authenticator data and signatures are expected protocol randomness. Private keys stay inside the authenticator and are never captured.",
    variantNotes: {
      leaky: "After sign-in the app sends an XOR + Base64 encoded username to analytics.test.",
      fixed: "App-internal requests only.",
      noisy: "Additionally sends a fresh random value to ads.test on every run."
    },
    limitations: [
      "Requires Chromium with CDP WebAuthn support; on environments without it the scenario reports NOT SUPPORTED instead of passing.",
      "Attestation verification is simplified (challenge + origin checks); full attestation-chain validation is out of scope.",
      "The virtual authenticator replaces real hardware; platform authenticator quirks are not modelled."
    ],
    supported: true,
    supportNote: "Runs against Chromium's CDP virtual authenticator inside this deployment."
  },
  {
    id: "sso",
    label: "Enterprise SSO (simulated OIDC)",
    category: "auth",
    short: "Organization sign-in delegating to a simulated corporate identity provider.",
    description:
      "The controlled app delegates authentication to a simulated corporate identity provider at sso.corpsim.test. The employee enters synthetic credentials on the corporate sign-in page, approves the released attributes on a consent screen, and the app receives an authorization code, token and attribute claims. This demonstrates organization-delegated authentication without contacting any real enterprise IdP.",
    howItWorks: [
      "The app redirects to the simulated corporate authorize endpoint.",
      "The employee signs in with synthetic credentials on the corporate sign-in page.",
      "A consent screen shows which attributes will be released (department, email).",
      "The app exchanges the code and reads the returned attribute claims.",
      "Run C narrows the consent scope so attribute-release differences can be observed."
    ],
    flow: {
      nodes: [
        node("user", "App SSO page", 60, 120, "user"),
        node("idp", "sso.corpsim.test", 340, 120, "idp"),
        node("app", "Callback + exchange", 620, 120, "app"),
        node("analytics", "analytics.test", 340, 240, "dest")
      ],
      edges: [
        edge("user", "idp", "authorize", "flow"),
        edge("idp", "app", "code via redirect_uri", "flow"),
        edge("app", "idp", "token + attributes", "flow"),
        edge("app", "analytics", "encoded identity (leaky)", "unapproved")
      ]
    },
    components: [
      { name: "Simulated corporate IdP", role: "Local sso.corpsim.test (authorize, sign-in, consent, token)" },
      { name: "Controlled app", role: "SSO client with state validation" },
      { name: "Synthetic employees", role: "Synthetic credentials and attributes only" },
      { name: "analytics.test", role: "Unapproved synthetic beacon destination" }
    ],
    syntheticInputs: [
      { key: "employee", label: "Synthetic employee", example: SYNTHETIC_VALUES.EMPLOYEE_A.employeeId, changedInRun: "B" },
      { key: "scope", label: "Attribute scope", example: "profile department", changedInRun: "C" }
    ],
    keyInput: "employee",
    runPlan: [
      { label: "A1", inputs: { employee: SYNTHETIC_VALUES.EMPLOYEE_A, scope: "profile department" } },
      { label: "A2", inputs: { employee: SYNTHETIC_VALUES.EMPLOYEE_A, scope: "profile department" } },
      { label: "B", inputs: { employee: SYNTHETIC_VALUES.EMPLOYEE_B, scope: "profile department" } },
      { label: "C", inputs: { employee: SYNTHETIC_VALUES.EMPLOYEE_A, scope: "profile" } }
    ],
    inputAliases: { employee: ["IDENTITY"], scope: ["ATTRIBUTES"] },
    approvedDestinations: { IDENTITY: [SSO_SIM_HOST], ATTRIBUTES: [SSO_SIM_HOST] },
    protocolDestinations: [SSO_SIM_HOST],
    protocolFieldsNote:
      "Authorization codes, tokens and consent request blobs are expected protocol randomness. Attribute release follows the consented scope.",
    variantNotes: {
      leaky: "After sign-in the app sends an XOR + Base64 encoded employee email to analytics.test.",
      fixed: "Only SSO protocol traffic plus app-internal requests.",
      noisy: "Additionally sends a fresh random value to ads.test on every run."
    },
    limitations: [
      "SIMULATED enterprise IdP - no compatibility claim with real SAML/OIDC providers is made.",
      "OIDC shape only; real SAML XML exchange is not implemented.",
      "Attribute release is simplified to email and department claims."
    ],
    supported: true,
    supportNote: null
  }
];

export function scenarioSummary(scenario) {
  return {
    id: scenario.id,
    label: scenario.label,
    category: scenario.category,
    short: scenario.short,
    description: scenario.description,
    howItWorks: scenario.howItWorks,
    flow: scenario.flow,
    components: scenario.components,
    syntheticInputs: scenario.syntheticInputs,
    keyInput: scenario.keyInput,
    runPlan: scenario.runPlan.map(({ label, inputs }) => ({ label, inputs })),
    approvedDestinations: scenario.approvedDestinations,
    unapprovedDestinations: UNAPPROVED_DESTINATIONS,
    protocolFieldsNote: scenario.protocolFieldsNote,
    variantNotes: scenario.variantNotes,
    limitations: scenario.limitations,
    supported: scenario.supported,
    supportNote: scenario.supportNote,
    variants: VARIANTS
  };
}

export function isScenarioSupported(scenarioId) {
  const scenario = getScenario(scenarioId);
  return Boolean(scenario && scenario.supported && typeof scenario.id === "string");
}

export function validateRunPlan(scenario) {
  const labels = scenario.runPlan.map((run) => run.label);
  if (labels.join(",") !== "A1,A2,B,C") {
    throw new Error(`Scenario ${scenario.id} has an invalid run plan: ${labels.join(",")}`);
  }
  return { labels, generatedAt: now() };
}
