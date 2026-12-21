// In-memory limiter. ResuMate runs as a single container, so per-process counts are enough.
export function rateLimit({ windowMs, max, key = (req) => req.ip, message = "Too many requests. Please try again in a few minutes." }) {
  const hits = new Map();

  setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits) if (entry.resetAt <= now) hits.delete(key);
  }, windowMs).unref();

  return (req, res, next) => {
    const now = Date.now();
    const id = key(req);
    const entry = hits.get(id);
    if (!entry || entry.resetAt <= now) {
      hits.set(id, { count: 1, resetAt: now + windowMs });
      return next();
    }
    if (++entry.count <= max) return next();

    res.set("Retry-After", String(Math.ceil((entry.resetAt - now) / 1000)));
    return res.status(429).json({ error: message });
  };
}
