import crypto from 'node:crypto';
import type { ClassroomStudentProgress, ClassroomSummary } from '../../frontend/src/types/auth.js';
import { getDb } from '../db/client.js';
import { AppError } from '../utils/AppError.js';
import { recordAuditEvent } from './audit.service.js';

export function createClassroom(
  teacherId: string,
  name: string,
  assignedExperimentIds: string[],
): ClassroomSummary {
  const db = getDb();
  const id = crypto.randomUUID();
  const joinCode = `QL-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const now = new Date().toISOString();

  db.prepare(
    `
    INSERT INTO classrooms (id, name, join_code, teacher_id, assigned_experiment_ids, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `,
  ).run(id, name.trim(), joinCode, teacherId, JSON.stringify(assignedExperimentIds), now);

  const teacher = db.prepare('SELECT name FROM users WHERE id = ?').get(teacherId) as {
    name: string;
  };

  recordAuditEvent({
    userId: teacherId,
    action: 'CLASSROOM_CREATED',
    resource: `classrooms/${id}`,
    metadata: { joinCode },
  });

  return {
    id,
    name: name.trim(),
    joinCode,
    teacherId,
    teacherName: teacher?.name ?? 'Instructor',
    memberCount: 0,
    assignedExperimentIds,
    createdAt: now,
  };
}

export function joinClassroomByCode(studentId: string, joinCode: string): ClassroomSummary {
  const db = getDb();
  const normalized = joinCode.trim().toUpperCase();
  const classroom = db.prepare('SELECT * FROM classrooms WHERE join_code = ?').get(normalized) as
    | {
        id: string;
        name: string;
        join_code: string;
        teacher_id: string;
        assigned_experiment_ids: string;
        created_at: string;
      }
    | undefined;

  if (!classroom) {
    throw new AppError(`Classroom code "${normalized}" not found`, 404, 'CLASSROOM_NOT_FOUND');
  }

  db.prepare(
    `
    INSERT INTO classroom_memberships (id, classroom_id, student_id, joined_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(classroom_id, student_id) DO NOTHING
  `,
  ).run(crypto.randomUUID(), classroom.id, studentId, new Date().toISOString());

  const countRow = db
    .prepare('SELECT COUNT(*) as c FROM classroom_memberships WHERE classroom_id = ?')
    .get(classroom.id) as { c: number };
  const teacher = db.prepare('SELECT name FROM users WHERE id = ?').get(classroom.teacher_id) as {
    name: string;
  };

  return {
    id: classroom.id,
    name: classroom.name,
    joinCode: classroom.join_code,
    teacherId: classroom.teacher_id,
    teacherName: teacher?.name ?? 'Instructor',
    memberCount: countRow.c,
    assignedExperimentIds: JSON.parse(classroom.assigned_experiment_ids) as string[],
    createdAt: classroom.created_at,
  };
}

export function listUserClassrooms(userId: string, role: string): ClassroomSummary[] {
  const db = getDb();
  const rows =
    role === 'ADMIN'
      ? (db
          .prepare(
            `
          SELECT c.*, u.name as teacher_name,
            (SELECT COUNT(*) FROM classroom_memberships m WHERE m.classroom_id = c.id) as member_count
          FROM classrooms c
          JOIN users u ON u.id = c.teacher_id
          ORDER BY c.created_at DESC
        `,
          )
          .all() as Array<{
          id: string;
          name: string;
          join_code: string;
          teacher_id: string;
          teacher_name: string;
          member_count: number;
          assigned_experiment_ids: string;
          created_at: string;
        }>)
      : role === 'TEACHER'
        ? (db
            .prepare(
              `
              SELECT c.*, u.name as teacher_name,
                (SELECT COUNT(*) FROM classroom_memberships m WHERE m.classroom_id = c.id) as member_count
              FROM classrooms c
              JOIN users u ON u.id = c.teacher_id
              WHERE c.teacher_id = ?
              ORDER BY c.created_at DESC
            `,
            )
            .all(userId) as Array<{
            id: string;
            name: string;
            join_code: string;
            teacher_id: string;
            teacher_name: string;
            member_count: number;
            assigned_experiment_ids: string;
            created_at: string;
          }>)
        : (db
            .prepare(
              `
              SELECT c.*, u.name as teacher_name,
                (SELECT COUNT(*) FROM classroom_memberships m2 WHERE m2.classroom_id = c.id) as member_count
              FROM classroom_memberships m
              JOIN classrooms c ON c.id = m.classroom_id
              JOIN users u ON u.id = c.teacher_id
              WHERE m.student_id = ?
              ORDER BY c.created_at DESC
            `,
            )
            .all(userId) as Array<{
            id: string;
            name: string;
            join_code: string;
            teacher_id: string;
            teacher_name: string;
            member_count: number;
            assigned_experiment_ids: string;
            created_at: string;
          }>);

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    joinCode: r.join_code,
    teacherId: r.teacher_id,
    teacherName: r.teacher_name,
    memberCount: r.member_count,
    assignedExperimentIds: JSON.parse(r.assigned_experiment_ids) as string[],
    createdAt: r.created_at,
  }));
}

export function getClassroomRosterProgress(
  classroomId: string,
  requesterId: string,
  role: string,
): ClassroomStudentProgress[] {
  const db = getDb();
  const classroom = db
    .prepare('SELECT teacher_id FROM classrooms WHERE id = ?')
    .get(classroomId) as { teacher_id: string } | undefined;

  if (!classroom) {
    throw new AppError('Classroom not found', 404, 'CLASSROOM_NOT_FOUND');
  }
  if (role !== 'ADMIN' && classroom.teacher_id !== requesterId) {
    throw new AppError(
      'Only the classroom teacher or admin may view student progress',
      403,
      'FORBIDDEN',
    );
  }

  const students = db
    .prepare(
      `
      SELECT u.id as student_id, u.name as student_name, u.email as student_email,
        (SELECT COUNT(*) FROM simulation_states s WHERE s.user_id = u.id) as runs_count,
        (SELECT MAX(s.created_at) FROM simulation_states s WHERE s.user_id = u.id) as last_active_at,
        (SELECT e.title FROM simulation_states s JOIN experiments e ON e.id = s.experiment_id
         WHERE s.user_id = u.id ORDER BY s.created_at DESC LIMIT 1) as recent_experiment_title
      FROM classroom_memberships m
      JOIN users u ON u.id = m.student_id
      WHERE m.classroom_id = ?
      ORDER BY u.name ASC
    `,
    )
    .all(classroomId) as Array<{
    student_id: string;
    student_name: string;
    student_email: string | null;
    runs_count: number;
    last_active_at: string | null;
    recent_experiment_title: string | null;
  }>;

  return students.map((s) => ({
    studentId: s.student_id,
    studentName: s.student_name,
    studentEmail: s.student_email,
    runsCount: s.runs_count,
    lastActiveAt: s.last_active_at,
    recentExperimentTitle: s.recent_experiment_title,
  }));
}
