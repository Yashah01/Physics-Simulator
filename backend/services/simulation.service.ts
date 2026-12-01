import crypto from 'node:crypto';
import type { PaginatedResponse } from '../../frontend/src/types/auth.js';
import type {
  SavedSimulationRecord,
  SimulationParams,
} from '../../frontend/src/types/experiment.js';
import { getDb, runInTransaction } from '../db/client.js';
import { AppError } from '../utils/AppError.js';
import { logger } from '../utils/logger.js';
import { recordAuditEvent } from './audit.service.js';

interface SimRow {
  id: string;
  user_id: string;
  experiment_id: string;
  experiment_title: string;
  experiment_category: string;
  title: string;
  variables: string;
  results: string;
  notes: string | null;
  snapshot_url: string | null;
  created_at: string;
  updated_at: string;
}

function mapSimRow(row: SimRow): SavedSimulationRecord {
  return {
    id: row.id,
    userId: row.user_id,
    experimentId: row.experiment_id,
    experimentTitle: row.experiment_title,
    experimentCategory: row.experiment_category,
    title: row.title,
    variables: JSON.parse(row.variables) as SimulationParams,
    results: JSON.parse(row.results) as Record<string, number>,
    notes: row.notes,
    snapshotUrl: row.snapshot_url,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function saveSimulationState(input: {
  userId: string;
  experimentId: string;
  title: string;
  variables: SimulationParams;
  results: Record<string, number>;
  notes?: string;
  snapshotUrl?: string;
}): SavedSimulationRecord {
  const db = getDb();
  const exp = db
    .prepare('SELECT id, title, category FROM experiments WHERE id = ? OR slug = ?')
    .get(input.experimentId, input.experimentId) as
    { id: string; title: string; category: string } | undefined;

  if (!exp) {
    throw new AppError(`Experiment ${input.experimentId} not found`, 404, 'EXPERIMENT_NOT_FOUND');
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  db.prepare(
    `
    INSERT INTO simulation_states (id, user_id, experiment_id, title, variables, results, notes, snapshot_url, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `,
  ).run(
    id,
    input.userId,
    exp.id,
    input.title,
    JSON.stringify(input.variables),
    JSON.stringify(input.results),
    input.notes ?? null,
    input.snapshotUrl ?? null,
    now,
    now,
  );

  recordAuditEvent({
    userId: input.userId,
    action: 'SIMULATION_STATE_SAVED',
    resource: `simulation_states/${id}`,
    metadata: { experimentId: exp.id },
  });

  return {
    id,
    userId: input.userId,
    experimentId: exp.id,
    experimentTitle: exp.title,
    experimentCategory: exp.category,
    title: input.title,
    variables: input.variables,
    results: input.results,
    notes: input.notes ?? null,
    snapshotUrl: input.snapshotUrl ?? null,
    createdAt: now,
    updatedAt: now,
  };
}

export function getSimulationStateById(id: string): SavedSimulationRecord {
  const db = getDb();
  const row = db
    .prepare(
      `
      SELECT s.*, e.title as experiment_title, e.category as experiment_category
      FROM simulation_states s
      JOIN experiments e ON e.id = s.experiment_id
      WHERE s.id = ?
    `,
    )
    .get(id) as SimRow | undefined;

  if (!row) {
    throw new AppError('Simulation record not found', 404, 'RECORD_NOT_FOUND');
  }
  return mapSimRow(row);
}

export function getPaginatedUserHistory(
  userId: string,
  page = 1,
  limit = 10,
  category?: string,
): PaginatedResponse<SavedSimulationRecord> {
  const db = getDb();
  const offset = (page - 1) * limit;
  const params: Array<string | number> = [userId];
  let whereSql = 'WHERE s.user_id = ?';

  if (category && category !== 'All') {
    whereSql += ' AND e.category = ?';
    params.push(category);
  }

  const countRow = db
    .prepare(
      `SELECT COUNT(*) as total FROM simulation_states s JOIN experiments e ON e.id = s.experiment_id ${whereSql}`,
    )
    .get(...params) as { total: number };

  const rows = db
    .prepare(
      `
      SELECT s.*, e.title as experiment_title, e.category as experiment_category
      FROM simulation_states s
      JOIN experiments e ON e.id = s.experiment_id
      ${whereSql}
      ORDER BY s.created_at DESC
      LIMIT ? OFFSET ?
    `,
    )
    .all(...params, limit, offset) as unknown as SimRow[];

  return {
    items: rows.map(mapSimRow),
    total: countRow.total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(countRow.total / limit)),
  };
}

export function deleteSimulationState(
  recordId: string,
  requesterId: string,
  isAdmin: boolean,
): void {
  const db = getDb();
  const existing = db
    .prepare('SELECT id, user_id FROM simulation_states WHERE id = ?')
    .get(recordId) as { id: string; user_id: string } | undefined;

  if (!existing) {
    throw new AppError('Simulation record not found', 404, 'RECORD_NOT_FOUND');
  }
  if (!isAdmin && existing.user_id !== requesterId) {
    throw new AppError('Access denied to delete another user record', 403, 'FORBIDDEN_IDOR');
  }
  db.prepare('DELETE FROM simulation_states WHERE id = ?').run(recordId);
  recordAuditEvent({
    userId: requesterId,
    action: 'SIMULATION_STATE_DELETED',
    resource: `simulation_states/${recordId}`,
  });
}

// Guest Account Merge Service:
// Safely migrates all SimulationState records from guestId -> permanent userId inside an atomic ACID transaction.
export function mergeGuestAccountData(
  guestId: string,
  targetUserId: string,
): { mergedRecordsCount: number } {
  if (!guestId || guestId === targetUserId) {
    return { mergedRecordsCount: 0 };
  }

  return runInTransaction((db) => {
    const guestUser = db.prepare('SELECT id, role FROM users WHERE id = ?').get(guestId) as
      { id: string; role: string } | undefined;

    if (!guestUser || guestUser.role !== 'GUEST') {
      return { mergedRecordsCount: 0 };
    }

    const targetUser = db.prepare('SELECT id FROM users WHERE id = ?').get(targetUserId) as
      { id: string } | undefined;

    if (!targetUser) {
      throw new AppError('Target permanent user account not found', 404, 'USER_NOT_FOUND');
    }

    const updateResult = db
      .prepare('UPDATE simulation_states SET user_id = ?, updated_at = ? WHERE user_id = ?')
      .run(targetUserId, new Date().toISOString(), guestId);

    // Clean up temporary guest sessions and guest shell account atomically
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(guestId);
    db.prepare('DELETE FROM users WHERE id = ? AND role = ?').run(guestId, 'GUEST');

    const mergedRecordsCount = Number(updateResult.changes ?? 0);
    logger.info({ guestId, targetUserId, mergedRecordsCount }, 'Guest simulation history merged');

    recordAuditEvent({
      userId: targetUserId,
      action: 'GUEST_HISTORY_MERGED',
      resource: `users/${targetUserId}`,
      metadata: { guestId, mergedRecordsCount },
    });

    return { mergedRecordsCount };
  });
}
