import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/AppError.js';

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

// Sliding-window rate limiter protecting API endpoints against abuse / DoS
export function rateLimitMiddleware(maxRequests = 120, windowMs = 60_000) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (process.env.NODE_ENV === 'test') {
      next();
      return;
    }
    const key = `${req.ip ?? 'local'}:${req.baseUrl}`;
    const now = Date.now();
    const entry = buckets.get(key);

    if (!entry || entry.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      res.setHeader('X-RateLimit-Remaining', String(maxRequests - 1));
      next();
      return;
    }

    if (entry.count >= maxRequests) {
      throw new AppError('Too many requests. Please slow down.', 429, 'RATE_LIMIT_EXCEEDED');
    }

    entry.count += 1;
    res.setHeader('X-RateLimit-Remaining', String(maxRequests - entry.count));
    next();
  };
}
