import test from "node:test";
import assert from "node:assert/strict";
import { parseGoogleAuthUrl } from "../../../client/src/lib/oauthInspector.js";

test("Permission Inspector parses standard, review-needed, and unknown scopes + redirect_uri", () => {
  const url =
    "https://accounts.google.com/o/oauth2/v2/auth" +
    "?client_id=demo-client" +
    "&redirect_uri=https%3A%2F%2Fapp.example.test%2Fcb" +
    "&response_type=code" +
    "&scope=openid%20email%20profile%20https%3A%2F%2Fwww.googleapis.com%2Fauth%2Fgmail.readonly%20custom.unknown.scope";

  const { error, result } = parseGoogleAuthUrl(url);
  assert.equal(error, null);
  assert.equal(result.redirectUri, "https://app.example.test/cb");
  assert.equal(result.clientId, "demo-client");
  assert.equal(result.scopes.length, 5);

  const byScope = Object.fromEntries(result.scopes.map((s) => [s.scope, s]));
  assert.equal(byScope.openid.status, "Standard");
  assert.equal(byScope.email.status, "Standard");
  assert.equal(byScope.profile.status, "Standard");
  assert.equal(byScope["https://www.googleapis.com/auth/gmail.readonly"].status, "Review needed");
  assert.equal(byScope["custom.unknown.scope"].status, "Unknown");
  assert.equal(byScope["custom.unknown.scope"].description, "Unknown");
});

test("Permission Inspector rejects non-URL input without throwing", () => {
  const { error, result } = parseGoogleAuthUrl("not-a-valid-url");
  assert.ok(error);
  assert.equal(result, null);
});
