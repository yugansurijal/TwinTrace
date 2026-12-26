import test from "node:test";
import assert from "node:assert/strict";
import { hashPassword, verifyPassword } from "../../src/auth/passwords.js";
import { createLoginRateLimiter } from "../../src/auth/rateLimit.js";
import { parseCookies, serializeSessionCookie, clearSessionCookie } from "../../src/auth/cookies.js";
import { signValue, verifySignedValue, looksRandom, deltaLooksRandom, truncate } from "../../src/lib/util.js";
import { requireEmail, requirePassword, requireEnum, requireId, ValidationError } from "../../src/lib/validate.js";
import { scenarioList, validateRunPlan } from "../../src/engine/scenarios.js";

test("password hashing uses a salted scrypt format and verifies correctly", () => {
  const hash = hashPassword("correct horse battery");
  assert.match(hash, /^scrypt\$16384\$8\$1\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
  assert.equal(verifyPassword("correct horse battery", hash), true);
  assert.equal(verifyPassword("wrong password", hash), false);
  const secondHash = hashPassword("correct horse battery");
  assert.notEqual(hash, secondHash, "salts must be unique per hash");
});

test("verifyPassword rejects malformed stored hashes", () => {
  assert.equal(verifyPassword("x", "garbage"), false);
  assert.equal(verifyPassword("x", "bcrypt$abc"), false);
});

test("login rate limiter allows up to max failures then blocks", () => {
  const limiter = createLoginRateLimiter({ windowMs: 60000, maxFailures: 3 });
  const ip = "203.0.113.9";
  const email = "victim@test.dev";
  for (let i = 0; i < 3; i += 1) {
    assert.equal(limiter.check(email, ip).allowed, true);
    limiter.recordFailure(email, ip);
  }
  const blocked = limiter.check(email, ip);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds > 0);
  limiter.reset(email, ip);
  assert.equal(limiter.check(email, ip).allowed, true);
});

test("rate limiter is keyed per ip+email", () => {
  const limiter = createLoginRateLimiter({ windowMs: 60000, maxFailures: 2 });
  limiter.recordFailure("a@test.dev", "1.1.1.1");
  limiter.recordFailure("a@test.dev", "1.1.1.1");
  assert.equal(limiter.check("a@test.dev", "1.1.1.1").allowed, false);
  assert.equal(limiter.check("a@test.dev", "2.2.2.2").allowed, true);
  assert.equal(limiter.check("b@test.dev", "1.1.1.1").allowed, true);
});

test("cookie helpers parse and serialize safely", () => {
  const header = "a=1; twintrace_session=abc123; b=2";
  const cookies = parseCookies(header);
  assert.equal(cookies.twintrace_session, "abc123");
  const secure = serializeSessionCookie("twintrace_session", "tok", { maxAgeSeconds: 60, secure: true });
  assert.match(secure, /HttpOnly/);
  assert.match(secure, /SameSite=Lax/);
  assert.match(secure, /Secure/);
  const plain = serializeSessionCookie("twintrace_session", "tok", { maxAgeSeconds: 60, secure: false });
  assert.doesNotMatch(plain, /Secure/);
  assert.match(clearSessionCookie("twintrace_session", { secure: false }), /Max-Age=0/);
});

test("signed values round-trip and reject tampering", () => {
  const secret = "test-secret";
  const token = signValue({ email: "a@test.dev" }, secret, 60000);
  assert.equal(verifySignedValue(token, secret)?.email, "a@test.dev");
  assert.equal(verifySignedValue(`${token}x`, secret), null);
  assert.equal(verifySignedValue(token, "other-secret"), null);
  const expired = signValue({ email: "a@test.dev" }, secret, -1);
  assert.equal(verifySignedValue(expired, secret), null);
});

test("randomness heuristics classify protocol values and reject personal data", () => {
  assert.equal(looksRandom("ETpd4Oiafq0rhtR_7yfa7Q"), true);
  assert.equal(looksRandom("0f3a9b8c7d6e5f4a"), true);
  assert.equal(looksRandom("alex@example.test"), false);
  assert.equal(looksRandom("+9779800000000"), false);
  assert.equal(deltaLooksRandom("code is 123456. expires", "code is 654321. expires"), true);
  assert.equal(deltaLooksRandom("same", "same"), false);
});

test("truncate caps long strings", () => {
  assert.equal(truncate("a".repeat(100), 10).length <= 32, true);
  assert.equal(truncate(null, 10), null);
});

test("validators enforce the expected formats", () => {
  assert.equal(requireEmail("User@Test.DEV"), "user@test.dev");
  assert.throws(() => requireEmail("not-an-email"), ValidationError);
  assert.throws(() => requirePassword("short"), ValidationError);
  assert.equal(requirePassword("longenough1"), "longenough1");
  assert.throws(() => requireEnum("weird", "variant", ["leaky"]), ValidationError);
  assert.equal(requireEnum("leaky", "variant", ["leaky"]), "leaky");
  assert.throws(() => requireId("../../etc/passwd"), ValidationError);
  assert.equal(requireId("36a0db7b-c3b9-48ea-801f-f97501e8e44a"), "36a0db7b-c3b9-48ea-801f-f97501e8e44a");
});

test("scenario registry has valid run plans and metadata", () => {
  const scenarios = scenarioList();
  assert.ok(scenarios.length >= 8, "expected the signup demo plus seven lab scenarios");
  const ids = new Set(scenarios.map((scenario) => scenario.id));
  for (const required of ["signup", "password", "oauth", "magic", "otp-email", "otp-sms", "passkey", "sso"]) {
    assert.ok(ids.has(required), `missing scenario ${required}`);
  }
  for (const scenario of scenarios) {
    const plan = validateRunPlan(scenario);
    assert.deepEqual(plan.labels, ["A1", "A2", "B", "C"]);
    assert.ok(scenario.limitations.length > 0, `${scenario.id} needs documented limitations`);
    assert.ok(scenario.flow?.nodes?.length > 0, `${scenario.id} needs a flow diagram`);
  }
});
