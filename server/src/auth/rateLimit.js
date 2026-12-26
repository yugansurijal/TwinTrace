/**
 * Fixed-window login rate limiter (in-memory). Keyed by IP + email so an
 * attacker cannot lock out a victim from every network, and one client cannot
 * brute-force many accounts from a single IP.
 */
export function createLoginRateLimiter({ windowMs, maxFailures }) {
  const attempts = new Map();
  let cleanupTimer = null;

  function key(email, ip) {
    return `${ip}|${String(email || "").toLowerCase()}`;
  }

  function cleanup() {
    const cutoff = Date.now() - windowMs;
    for (const [k, entry] of attempts) {
      if (entry.firstAt < cutoff) attempts.delete(k);
    }
  }

  return {
    check(email, ip) {
      cleanup();
      const entry = attempts.get(key(email, ip));
      if (!entry) return { allowed: true, failures: 0, retryAfterSeconds: 0 };
      const windowElapsed = Date.now() - entry.firstAt >= windowMs;
      if (windowElapsed) return { allowed: true, failures: 0, retryAfterSeconds: 0 };
      const failures = entry.count;
      if (failures >= maxFailures) {
        const retryAfterSeconds = Math.max(
          1,
          Math.ceil((entry.firstAt + windowMs - Date.now()) / 1000)
        );
        return { allowed: false, failures, retryAfterSeconds };
      }
      return { allowed: true, failures, retryAfterSeconds: 0 };
    },
    recordFailure(email, ip) {
      const k = key(email, ip);
      const entry = attempts.get(k);
      if (!entry || Date.now() - entry.firstAt >= windowMs) {
        attempts.set(k, { count: 1, firstAt: Date.now() });
      } else {
        entry.count += 1;
      }
    },
    reset(email, ip) {
      attempts.delete(key(email, ip));
    },
    start() {
      if (cleanupTimer) return;
      cleanupTimer = setInterval(cleanup, windowMs).unref();
    },
    stop() {
      if (cleanupTimer) clearInterval(cleanupTimer);
      cleanupTimer = null;
    }
  };
}
