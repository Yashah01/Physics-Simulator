import type { PaginatedResponse } from '../../frontend/src/types/auth.js';
import type { ExperimentBlueprint, SimulationParams } from '../../frontend/src/types/experiment.js';
import { getDb } from '../db/client.js';
import { AppError } from '../utils/AppError.js';
import { cacheService } from './cache.service.js';

interface ExperimentRow {
  id: string;
  number: number;
  slug: string;
  title: string;
  category: string;
  objective: string;
  kernel: string;
  blueprint: string;
}

export function listExperiments(options: {
  page?: number;
  limit?: number;
  category?: string;
  search?: string;
}): PaginatedResponse<ExperimentBlueprint> {
  const db = getDb();
  const page = options.page ?? 1;
  const limit = options.limit ?? 24;
  const offset = (page - 1) * limit;

  const clauses: string[] = [];
  const params: Array<string | number> = [];

  if (options.category && options.category !== 'All') {
    clauses.push('category = ?');
    params.push(options.category);
  }

  if (options.search && options.search.trim()) {
    const term = `%${options.search.trim().toLowerCase()}%`;
    clauses.push(
      '(LOWER(title) LIKE ? OR LOWER(objective) LIKE ? OR LOWER(equations) LIKE ? OR LOWER(category) LIKE ?)',
    );
    params.push(term, term, term, term);
  }

  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const totalRow = db
    .prepare(`SELECT COUNT(*) as total FROM experiments ${whereSql}`)
    .get(...params) as { total: number };

  const rows = db
    .prepare(`SELECT blueprint FROM experiments ${whereSql} ORDER BY number ASC LIMIT ? OFFSET ?`)
    .all(...params, limit, offset) as unknown as Array<Pick<ExperimentRow, 'blueprint'>>;

  return {
    items: rows.map((r) => JSON.parse(r.blueprint) as ExperimentBlueprint),
    total: totalRow.total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(totalRow.total / limit)),
  };
}

export function getExperimentBlueprint(idOrSlug: string): ExperimentBlueprint {
  const db = getDb();
  const row = db
    .prepare('SELECT blueprint FROM experiments WHERE id = ? OR slug = ?')
    .get(idOrSlug, idOrSlug) as { blueprint: string } | undefined;

  if (!row) {
    throw new AppError(`Experiment "${idOrSlug}" not found`, 404, 'EXPERIMENT_NOT_FOUND');
  }
  return JSON.parse(row.blueprint) as ExperimentBlueprint;
}

export async function updateExperimentBlueprint(
  id: string,
  updates: {
    title?: string;
    objective?: string;
    defaultVariables?: SimulationParams;
  },
): Promise<ExperimentBlueprint> {
  const db = getDb();
  const existing = db
    .prepare('SELECT blueprint, default_variables FROM experiments WHERE id = ? OR slug = ?')
    .get(id, id) as { blueprint: string; default_variables: string } | undefined;

  if (!existing) {
    throw new AppError(`Experiment "${id}" not found`, 404, 'EXPERIMENT_NOT_FOUND');
  }

  const blueprint = JSON.parse(existing.blueprint) as ExperimentBlueprint;
  const currentDefaults = JSON.parse(existing.default_variables) as SimulationParams;

  if (updates.title) blueprint.title = updates.title;
  if (updates.objective) blueprint.objective = updates.objective;
  if (updates.defaultVariables) {
    for (const slider of blueprint.sliders) {
      const nextVal = updates.defaultVariables[slider.key];
      if (typeof nextVal === 'number') {
        slider.defaultValue = nextVal;
      }
    }
    Object.assign(currentDefaults, updates.defaultVariables);
  }

  const now = new Date().toISOString();
  db.prepare(
    `
    UPDATE experiments
    SET title = ?, objective = ?, default_variables = ?, blueprint = ?, updated_at = ?
    WHERE id = ?
  `,
  ).run(
    blueprint.title,
    blueprint.objective,
    JSON.stringify(currentDefaults),
    JSON.stringify(blueprint),
    now,
    blueprint.id,
  );

  // Automatic cache invalidation across experiment catalog endpoints
  await cacheService.invalidatePrefix('experiments');
  return blueprint;
}
