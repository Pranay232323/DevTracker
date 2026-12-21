const AppError = require("../utils/AppError");

function createRateLimiter({ windowMs = 15 * 60 * 1000, max = 60, message = "Too many requests. Please try again later." } = {}) {
  const hits = new Map();

  return (req, _res, next) => {
    const now = Date.now();
    const ip = req.ip || req.socket?.remoteAddress || "unknown";
    const key = `${req.baseUrl}:${ip}`;

    const entry = hits.get(key);
    if (!entry || now > entry.resetAt) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    entry.count += 1;
    if (entry.count > max) {
      return next(new AppError(message, 429));
    }

    if (hits.size > 5000) {
      for (const [k, v] of hits.entries()) {
        if (now > v.resetAt) hits.delete(k);
      }
    }

    next();
  };
}

module.exports = createRateLimiter;
