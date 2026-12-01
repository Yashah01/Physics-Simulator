import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

// Singleton database client supporting local ACID SQLite (zero-config) while mirroring
// our PostgreSQL Prisma schema (UUIDs, foreign keys, cascade deletes, indexes, transactions).
let dbInstance: DatabaseSync | null = null;
let currentDbPath: string | null = null;

function initSchema(db: DatabaseSync): void {
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE,
      encrypted_email TEXT,
      password_hash TEXT,
      name TEXT NOT NULL,
      title_prefix TEXT,
      role TEXT NOT NULL CHECK(role IN ('GUEST', 'STUDENT', 'TEACHER', 'ADMIN')),
      auth_provider TEXT NOT NULL DEFAULT 'local',
      institution TEXT,
      academic_level TEXT,
      department TEXT,
      teaching_level TEXT,
      avatar_url TEXT,
      last_login_ip TEXT,
      last_login_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

    CREATE TABLE IF NOT EXISTS oauth_identities (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      provider TEXT NOT NULL,
      provider_user_id TEXT NOT NULL,
      email TEXT,
      created_at TEXT NOT NULL,
      UNIQUE(provider, provider_user_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_oauth_user ON oauth_identities(user_id);

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      refresh_token_hash TEXT UNIQUE NOT NULL,
      ip_address TEXT,
      user_agent TEXT,
      expires_at TEXT NOT NULL,
      revoked_at TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

    CREATE TABLE IF NOT EXISTS webauthn_credentials (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      credential_id TEXT UNIQUE NOT NULL,
      public_key TEXT NOT NULL,
      counter INTEGER NOT NULL DEFAULT 0,
      device_label TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS classrooms (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      join_code TEXT UNIQUE NOT NULL,
      teacher_id TEXT NOT NULL,
      assigned_experiment_ids TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      FOREIGN KEY (teacher_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_classrooms_teacher ON classrooms(teacher_id);

    CREATE TABLE IF NOT EXISTS classroom_memberships (
      id TEXT PRIMARY KEY,
      classroom_id TEXT NOT NULL,
      student_id TEXT NOT NULL,
      joined_at TEXT NOT NULL,
      UNIQUE(classroom_id, student_id),
      FOREIGN KEY (classroom_id) REFERENCES classrooms(id) ON DELETE CASCADE,
      FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_memberships_student ON classroom_memberships(student_id);

    CREATE TABLE IF NOT EXISTS experiments (
      id TEXT PRIMARY KEY,
      number INTEGER UNIQUE NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      objective TEXT NOT NULL,
      kernel TEXT NOT NULL,
      equations TEXT NOT NULL,
      default_variables TEXT NOT NULL,
      blueprint TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_experiments_category ON experiments(category);

    CREATE TABLE IF NOT EXISTS simulation_states (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      experiment_id TEXT NOT NULL,
      title TEXT NOT NULL,
      variables TEXT NOT NULL,
      results TEXT NOT NULL,
      notes TEXT,
      snapshot_url TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (experiment_id) REFERENCES experiments(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_sim_states_user_created ON simulation_states(user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_sim_states_experiment ON simulation_states(experiment_id);

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      action TEXT NOT NULL,
      resource TEXT NOT NULL,
      correlation_id TEXT,
      ip_address TEXT,
      metadata TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_audit_user ON audit_logs(user_id, created_at DESC);
  `);

  // Safe additive column migration for existing local SQLite databases
  const existingCols = db.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>;
  const colNames = new Set(existingCols.map((c) => c.name));
  const extraCols: Array<[string, string]> = [
    ['title_prefix', 'TEXT'],
    ['institution', 'TEXT'],
    ['academic_level', 'TEXT'],
    ['department', 'TEXT'],
    ['teaching_level', 'TEXT'],
  ];
  for (const [col, def] of extraCols) {
    if (!colNames.has(col)) {
      db.exec(`ALTER TABLE users ADD COLUMN ${col} ${def}`);
    }
  }
}

export function getDb(customPath?: string): DatabaseSync {
  const defaultPath = process.env.VERCEL
    ? '/tmp/quantumlab.db'
    : env.NODE_ENV === 'test'
      ? ':memory:'
      : env.SQLITE_PATH;
  const targetPath = customPath ?? defaultPath;
  if (dbInstance && currentDbPath === targetPath) {
    return dbInstance;
  }

  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }

  if (targetPath !== ':memory:') {
    const dir = path.dirname(path.resolve(targetPath));
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new DatabaseSync(targetPath);
  initSchema(db);
  dbInstance = db;
  currentDbPath = targetPath;
  logger.info({ targetPath }, 'Database singleton initialized');
  return db;
}

export function runInTransaction<T>(fn: (db: DatabaseSync) => T): T {
  const db = getDb();
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn(db);
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function closeDb(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
    currentDbPath = null;
  }
}
