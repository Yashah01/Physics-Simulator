import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { requestContext } from '../utils/logger.js';

export function correlationIdMiddleware(req: Request, res: Response, next: NextFunction): void {
  const incoming = req.header('X-Correlation-ID');
  const correlationId = incoming && incoming.length <= 128 ? incoming : crypto.randomUUID();
  res.setHeader('X-Correlation-ID', correlationId);
  requestContext.run({ correlationId }, () => {
    next();
  });
}
