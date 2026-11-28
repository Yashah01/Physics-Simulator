import type { NextFunction, Request, Response } from 'express';
import { cacheService } from '../services/cache.service.js';

export function cacheResponse(prefix: string, ttlSeconds = 120) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (req.method !== 'GET') {
      next();
      return;
    }
    const cacheKey = `${prefix}:${req.originalUrl}`;
    try {
      const cached = await cacheService.get<unknown>(cacheKey);
      if (cached !== null) {
        res.setHeader('X-Cache', 'HIT');
        res.setHeader('Cache-Control', `public, max-age=${ttlSeconds}, s-maxage=${ttlSeconds}`);
        res.json(cached);
        return;
      }
    } catch {
      // Graceful fallback to DB on cache failure
    }

    const originalJson = res.json.bind(res);
    res.json = ((body: unknown) => {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        void cacheService.set(cacheKey, body, ttlSeconds);
        res.setHeader('X-Cache', 'MISS');
        res.setHeader('Cache-Control', `public, max-age=${ttlSeconds}, s-maxage=${ttlSeconds}`);
      }
      return originalJson(body);
    }) as Response['json'];

    next();
  };
}
