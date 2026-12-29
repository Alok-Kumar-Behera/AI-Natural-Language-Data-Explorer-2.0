import type { NextFunction, Request, Response } from 'express';

interface WindowEntry {
  timestamps: number[];
}

export function createRateLimiter(options: {
  windowMs: number;
  maxRequests: number;
  keyPrefix: string;
  message?: string;
}) {
  const buckets = new Map<string, WindowEntry>();

  return function rateLimitMiddleware(req: Request, res: Response, next: NextFunction): void {
    const now = Date.now();
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${options.keyPrefix}:${clientIp}`;

    const entry = buckets.get(key) ?? { timestamps: [] };
    const cutoff = now - options.windowMs;
    entry.timestamps = entry.timestamps.filter((ts) => ts > cutoff);

    if (entry.timestamps.length >= options.maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((entry.timestamps[0] + options.windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        success: false,
        error: options.message || 'Too many requests. Please wait a moment before trying again.',
        retryAfterSeconds: retryAfterSec,
      });
      return;
    }

    entry.timestamps.push(now);
    buckets.set(key, entry);

    // Periodic prune when map grows
    if (buckets.size > 2000) {
      for (const [bucketKey, bucketVal] of buckets.entries()) {
        if (bucketVal.timestamps.every((ts) => ts <= cutoff)) {
          buckets.delete(bucketKey);
        }
      }
    }

    next();
  };
}
