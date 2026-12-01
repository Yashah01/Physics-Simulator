import crypto from 'node:crypto';
import { EXPERIMENTS_CATALOG } from '../../frontend/src/data/experimentsCatalog.js';
import { encryptEnvelope, hashPassword } from '../utils/crypto.js';
import { logger } from '../utils/logger.js';
import { getDb, runInTransaction } from './client.js';

export function seedDatabase(): void {
  const db = getDb();
  const now = new Date().toISOString();

  runInTransaction(() => {
    const upsertExp = db.prepare(`
      INSERT INTO experiments (id, number, slug, title, category, objective, kernel, equations, default_variables, blueprint, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        title = excluded.title,
        category = excluded.category,
        objective = excluded.objective,
        kernel = excluded.kernel,
        equations = excluded.equations,
        default_variables = excluded.default_variables,
        blueprint = excluded.blueprint,
        updated_at = excluded.updated_at
    `);

    for (const exp of EXPERIMENTS_CATALOG) {
      const defaults: Record<string, number | boolean> = {};
      for (const s of exp.sliders) defaults[s.key] = s.defaultValue;
      for (const t of exp.toggles) defaults[t.key] = t.defaultValue;

      upsertExp.run(
        exp.id,
        exp.number,
        exp.slug,
        exp.title,
        exp.category,
        exp.objective,
        exp.kernel,
        JSON.stringify(exp.equations),
        JSON.stringify(defaults),
        JSON.stringify(exp),
        now,
        now,
      );
    }

    // Seed demo accounts (Student, Teacher, Admin) if missing so RBAC & Classroom flows are immediately testable
    const existingTeacher = db
      .prepare('SELECT id FROM users WHERE email = ?')
      .get('teacher@quantumlab.edu') as { id: string } | undefined;

    if (!existingTeacher) {
      const teacherId = crypto.randomUUID();
      const studentId = crypto.randomUUID();
      const adminId = crypto.randomUUID();

      const insertUser = db.prepare(`
        INSERT INTO users (id, email, encrypted_email, password_hash, name, role, auth_provider, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, 'local', ?, ?)
      `);

      insertUser.run(
        teacherId,
        'teacher@quantumlab.edu',
        encryptEnvelope('teacher@quantumlab.edu'),
        hashPassword('QuantumTeacher!1'),
        'Dr. Elena Vance',
        'TEACHER',
        now,
        now,
      );
      insertUser.run(
        studentId,
        'student@quantumlab.edu',
        encryptEnvelope('student@quantumlab.edu'),
        hashPassword('QuantumStudent!1'),
        'Alex Mercer',
        'STUDENT',
        now,
        now,
      );
      insertUser.run(
        adminId,
        'admin@quantumlab.edu',
        encryptEnvelope('admin@quantumlab.edu'),
        hashPassword('QuantumAdmin!1'),
        'Lab Administrator',
        'ADMIN',
        now,
        now,
      );

      // Seed one sample classroom & sample simulation state for immediate dashboard exploration
      const classroomId = crypto.randomUUID();
      db.prepare(
        `
        INSERT INTO classrooms (id, name, join_code, teacher_id, assigned_experiment_ids, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `,
      ).run(
        classroomId,
        'AP Physics C // Quantum & Mechanics Lab',
        'QLAB-42',
        teacherId,
        JSON.stringify(['exp-001', 'exp-058', 'exp-073', 'exp-005']),
        now,
      );

      db.prepare(
        `
        INSERT INTO classroom_memberships (id, classroom_id, student_id, joined_at)
        VALUES (?, ?, ?, ?)
      `,
      ).run(crypto.randomUUID(), classroomId, studentId, now);

      db.prepare(
        `
        INSERT INTO simulation_states (id, user_id, experiment_id, title, variables, results, notes, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      ).run(
        crypto.randomUUID(),
        studentId,
        'exp-058',
        'Double Slit Blue Laser Run (490nm)',
        JSON.stringify({
          wavelengthNm: 490,
          slitSeparation: 0.25,
          slitWidth: 0.04,
          screenDist: 1.8,
          slitCount: 2,
          showVectors: true,
          absoluteZero: true,
          showTrails: true,
        }),
        JSON.stringify({ fringeSpacing: 3.53, centralIntensity: 100 }),
        'Verified Δy = λL/d spacing cleanly on GLSL interference shader.',
        now,
        now,
      );
    }
  });

  logger.info({ experimentCount: EXPERIMENTS_CATALOG.length }, 'Database seed verified');
}

// Allow standalone CLI execution (`npm run db:seed`)
const isDirectCli = process.argv[1]?.endsWith('seed.ts') || process.argv[1]?.endsWith('seed.js');
if (isDirectCli) {
  seedDatabase();
}
