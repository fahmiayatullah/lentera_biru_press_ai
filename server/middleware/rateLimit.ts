import type { Request, Response, NextFunction } from 'express';

interface Bucket {
  timestamps: number[];
}

export interface RateLimiterOptions {
  maxRequests: number;
  windowMs: number;
}

export function createRateLimiter(options: RateLimiterOptions) {
  const buckets = new Map<string, Bucket>();
  const { maxRequests, windowMs } = options;

  const cleanup = () => {
    const cutoff = Date.now() - windowMs;
    for (const [key, bucket] of buckets.entries()) {
      const recent = bucket.timestamps.filter((t) => t > cutoff);
      if (recent.length === 0) {
        buckets.delete(key);
      } else {
        bucket.timestamps = recent;
      }
    }
  };

  const interval = setInterval(cleanup, Math.max(windowMs, 60000));
  if (typeof interval.unref === 'function') {
    interval.unref();
  }

  return function rateLimitMiddleware(req: Request, res: Response, next: NextFunction): void {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const cutoff = now - windowMs;
    const bucket = buckets.get(ip) ?? { timestamps: [] };
    bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);

    if (bucket.timestamps.length >= maxRequests) {
      const oldest = bucket.timestamps[0] ?? now;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: {
          code: 'RATE_LIMITED',
          message: `Batas permintaan AI tercapai. Silakan tunggu ${retryAfterSec} detik lalu coba lagi.`,
        },
      });
      return;
    }

    bucket.timestamps.push(now);
    buckets.set(ip, bucket);
    next();
  };
}
