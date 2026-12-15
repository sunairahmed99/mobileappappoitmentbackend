const buckets = new Map();

export const rateLimit = ({ limit = 10, windowMs = 60_000 } = {}) => (req, res, next) => {
  const now = Date.now();
  const key = `${req.ip}:${req.baseUrl}${req.path}`;
  let bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) bucket = { count: 0, resetAt: now + windowMs };
  bucket.count += 1;
  buckets.set(key, bucket);
  if (buckets.size > 5000) for (const [entry, value] of buckets) if (value.resetAt <= now) buckets.delete(entry);
  if (bucket.count > limit) return res.status(429).json({ success: false, message: 'Too many requests. Please try again shortly.' });
  next();
};
