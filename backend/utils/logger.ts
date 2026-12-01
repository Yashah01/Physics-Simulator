import { AsyncLocalStorage } from 'node:async_hooks';
import pino from 'pino';
import { env } from '../config/env.js';

export interface RequestLogContext {
  correlationId: string;
  userId?: string;
}

export const requestContext = new AsyncLocalStorage<RequestLogContext>();

// Structured JSON logger with automatic PII redaction and AsyncLocalStorage correlation IDs
export const logger = pino({
  level: env.NODE_ENV === 'test' ? 'silent' : env.NODE_ENV === 'production' ? 'info' : 'debug',
  redact: {
    paths: [
      'password',
      'passwordHash',
      'token',
      'accessToken',
      'refreshToken',
      'email',
      'req.headers.authorization',
      'req.headers.cookie',
      'body.password',
      'body.email',
      'body.token',
    ],
    censor: '[REDACTED]',
  },
  mixin() {
    const store = requestContext.getStore();
    return store ? { correlationId: store.correlationId, userId: store.userId } : {};
  },
});

export async function alertFatalError(message: string, error?: unknown): Promise<void> {
  logger.fatal({ err: error }, message);
  if (!env.ALERT_WEBHOOK_URL) return;
  try {
    await fetch(env.ALERT_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: `[QuantumLab FATAL] ${message} | correlationId=${requestContext.getStore()?.correlationId ?? 'none'}`,
      }),
    });
  } catch (webhookErr) {
    logger.error({ err: webhookErr }, 'Failed to deliver fatal alert webhook');
  }
}
