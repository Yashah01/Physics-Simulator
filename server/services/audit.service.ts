import crypto from 'node:crypto';
import { getDb } from '../db/client.js';
import { logger, requestContext } from '../utils/logger.js';

export interface AuditInput {
  userId?: string | null;
  action: string;
  resource: string;
  ipAddress?: string | null;
  metadata?: Record<string, unknown>;
}

// Append-only audit trail (WORM-aligned pattern for SIEM ingestion)
export function recordAuditEvent(input: AuditInput): void {
  try {
    const db = getDb();
    const correlationId = requestContext.getStore()?.correlationId ?? null;
    db.prepare(
      `
      INSERT INTO audit_logs (id, user_id, action, resource, correlation_id, ip_address, metadata, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `,
    ).run(
      crypto.randomUUID(),
      input.userId ?? null,
      input.action,
      input.resource,
      correlationId,
      input.ipAddress ?? null,
      JSON.stringify(input.metadata ?? {}),
      new Date().toISOString(),
    );
  } catch (err) {
    logger.warn({ err, action: input.action }, 'Audit log write skipped');
  }
}

export function listRecentAuditLogs(limit = 50): Array<{
  id: string;
  userId: string | null;
  action: string;
  resource: string;
  correlationId: string | null;
  ipAddress: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}> {
  const db = getDb();
  const rows = db
    .prepare(
      'SELECT id, user_id, action, resource, correlation_id, ip_address, metadata, created_at FROM audit_logs ORDER BY created_at DESC LIMIT ?',
    )
    .all(limit) as Array<{
    id: string;
    user_id: string | null;
    action: string;
    resource: string;
    correlation_id: string | null;
    ip_address: string | null;
    metadata: string;
    created_at: string;
  }>;
  return rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    action: r.action,
    resource: r.resource,
    correlationId: r.correlation_id,
    ipAddress: r.ip_address,
    metadata: JSON.parse(r.metadata) as Record<string, unknown>,
    createdAt: r.created_at,
  }));
}
