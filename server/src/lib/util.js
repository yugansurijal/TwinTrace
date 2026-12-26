import { createHash, createHmac, randomUUID } from "node:crypto";

export const now = () => Date.now();

export const newId = () => randomUUID();

export function sha256Hex(value) {
  return createHash("sha256").update(value).digest("hex");
}

export function base64Url(buffer) {
  return Buffer.from(buffer).toString("base64url");
}

export function hmacSign(payload, secret) {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

/** Signs a JSON object into `body.signature` (base64url) with expiry. */
export function signValue(data, secret, ttlMs = 120000) {
  const body = base64Url(JSON.stringify({ ...data, exp: now() + ttlMs }));
  return `${body}.${hmacSign(body, secret)}`;
}

/** Verifies a `body.signature` token produced by signValue. Returns payload or null. */
export function verifySignedValue(token, secret) {
  if (typeof token !== "string" || !token.includes(".")) return null;
  const [body, signature] = token.split(".");
  if (!body || !signature) return null;
  const expected = hmacSign(body, secret);
  if (expected.length !== signature.length) return null;
  if (!timingSafeEqualBuffer(Buffer.from(expected), Buffer.from(signature))) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (typeof payload.exp !== "number" || payload.exp < now()) return null;
    return payload;
  } catch {
    return null;
  }
}

function timingSafeEqualBuffer(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a[i] ^ b[i];
  return diff === 0;
}

export function safeJsonParse(text, fallback = null) {
  if (typeof text !== "string") return fallback;
  try {
    return JSON.parse(text);
  } catch {
    return fallback;
  }
}

export function truncate(value, max = 8000) {
  if (typeof value !== "string") return value;
  return value.length <= max ? value : `${value.slice(0, max)}…[truncated ${value.length - max} chars]`;
}

/** Shannon entropy per character of a string (bits/char). */
export function entropyPerChar(value) {
  if (!value || value.length < 2) return 0;
  const counts = new Map();
  for (const ch of value) counts.set(ch, (counts.get(ch) || 0) + 1);
  let entropy = 0;
  for (const count of counts.values()) {
    const p = count / value.length;
    entropy -= p * Math.log2(p);
  }
  return entropy;
}

const RANDOMISH_RE = /^[A-Za-z0-9_\-+=.%]+$/;

/** Heuristic: does this value look like generated protocol randomness (token/nonce)? */
export function looksRandom(value) {
  if (typeof value !== "string" || value.length < 12) return false;
  if (!RANDOMISH_RE.test(value)) return false;
  if (/^eyJ[A-Za-z0-9_\-]+\./.test(value)) return true; // JWT-shaped
  if (/^[0-9a-f]{16,}$/i.test(value)) return true; // long hex
  return entropyPerChar(value) >= 3.0;
}

/**
 * Given two strings that differ, extract the common prefix/suffix and decide
 * whether the varying middle part looks like protocol randomness (token in
 * an otherwise identical message, query value in an identical URL, ...).
 */
export function deltaLooksRandom(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  let start = 0;
  const minLen = Math.min(a.length, b.length);
  while (start < minLen && a[start] === b[start]) start += 1;
  let end = 0;
  while (
    end < minLen - start &&
    a[a.length - 1 - end] === b[b.length - 1 - end]
  ) end += 1;
  const middle = a.slice(start, a.length - end);
  const middleB = b.slice(start, b.length - end);
  return [middle, middleB].every(
    (part) =>
      (part.length >= 10 && looksRandom(part)) || /^[0-9]{4,}$/.test(part)
  );
}
