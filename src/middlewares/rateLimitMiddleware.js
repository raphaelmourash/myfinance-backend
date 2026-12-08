const buckets = new Map();

function createRateLimiter({ windowMs = 15 * 60 * 1000, max = 10, message = 'Muitas tentativas. Tente novamente mais tarde.' } = {}) {
  return (req, res, next) => {
    const ip = req.ip || req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown';
    const key = `${req.baseUrl}${req.path}:${ip}`;
    const now = Date.now();

    let entry = buckets.get(key);
    if (!entry || now >= entry.resetAt) {
      entry = { count: 0, resetAt: now + windowMs };
      buckets.set(key, entry);
    }

    entry.count += 1;

    if (entry.count > max) {
      const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        error: message,
        retryAfterSeconds: retryAfterSec,
      });
    }

    return next();
  };
}

function clearRateLimitBuckets() {
  buckets.clear();
}

module.exports = {
  createRateLimiter,
  clearRateLimitBuckets,
};
