import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type express from 'express';
import { createApp } from '../backend/app.js';
import { closeDb } from '../backend/db/client.js';
import type { AuthUser, PaginatedResponse } from '../frontend/src/types/auth.js';
import type {
  ExperimentBlueprint,
  SavedSimulationRecord,
} from '../frontend/src/types/experiment.js';

interface AuthApiPayload {
  user: AuthUser;
  accessToken: string;
  mergedGuestRecords?: number;
}

let app: express.Express;

beforeAll(() => {
  process.env.NODE_ENV = 'test';
  app = createApp();
});

afterAll(() => {
  closeDb();
});

describe('QuantumLab Full-Stack API, RBAC & Guest Merge', () => {
  it('returns health status and attaches X-Correlation-ID header', async () => {
    const res = await request(app).get('/api/health').set('X-Correlation-ID', 'trace-123');
    expect(res.status).toBe(200);
    expect(res.headers['x-correlation-id']).toBe('trace-123');
    const body = res.body as { status: string };
    expect(body.status).toBe('ok');
  });

  it('paginates and filters the 100-experiment catalog', async () => {
    const res = await request(app).get('/api/experiments?category=Optics%20%26%20Light&limit=50');
    expect(res.status).toBe(200);
    const body = res.body as PaginatedResponse<ExperimentBlueprint>;
    expect(body.total).toBe(11);
    expect(body.items.length).toBe(11);
  });

  it('creates guest session, saves state, and atomically merges guest history upon registration', async () => {
    const guestRes = await request(app).post('/api/auth/guest');
    expect(guestRes.status).toBe(201);
    const guestPayload = guestRes.body as AuthApiPayload;

    const saveRes = await request(app)
      .post('/api/simulations')
      .set('Authorization', `Bearer ${guestPayload.accessToken}`)
      .send({
        experimentId: 'exp-001',
        title: 'Guest Pendulum Trial',
        variables: { length: 3.0, mass: 5.0 },
        results: { period: 3.47 },
      });
    expect(saveRes.status).toBe(201);

    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Marie Curie',
      email: 'marie@quantumlab.test',
      password: 'StrongPassword!99',
      role: 'STUDENT',
      guestId: guestPayload.user.id,
    });
    expect(regRes.status).toBe(201);
    const regPayload = regRes.body as AuthApiPayload;
    expect(regPayload.mergedGuestRecords).toBe(1);

    const historyRes = await request(app)
      .get(`/api/users/${regPayload.user.id}/history`)
      .set('Authorization', `Bearer ${regPayload.accessToken}`);
    expect(historyRes.status).toBe(200);
    const historyBody = historyRes.body as PaginatedResponse<SavedSimulationRecord>;
    expect(historyBody.total).toBe(1);
    expect(historyBody.items[0].title).toBe('Guest Pendulum Trial');
  });

  it('links multiple OAuth providers automatically when verified email matches', async () => {
    const googleRes = await request(app).post('/api/auth/oauth/callback').send({
      provider: 'google',
      email: 'linked@quantumlab.test',
      name: 'Linked Physicist',
    });
    expect(googleRes.status).toBe(200);
    const firstPayload = googleRes.body as AuthApiPayload;

    const githubRes = await request(app).post('/api/auth/oauth/callback').send({
      provider: 'github',
      email: 'linked@quantumlab.test',
      name: 'Linked Physicist',
    });
    expect(githubRes.status).toBe(200);
    const secondPayload = githubRes.body as AuthApiPayload;
    expect(secondPayload.user.id).toBe(firstPayload.user.id);
    expect(secondPayload.user.linkedProviders).toContain('google');
    expect(secondPayload.user.linkedProviders).toContain('github');
  });

  it('enforces RBAC and anti-IDOR protection across user history and admin endpoints', async () => {
    const studentLogin = await request(app).post('/api/auth/login').send({
      email: 'student@quantumlab.edu',
      password: 'QuantumStudent!1',
    });
    expect(studentLogin.status).toBe(200);
    const studentPayload = studentLogin.body as AuthApiPayload;

    // Student cannot mutate catalog experiments (ADMIN only)
    const forbidUpdate = await request(app)
      .put('/api/experiments/exp-001')
      .set('Authorization', `Bearer ${studentPayload.accessToken}`)
      .send({ title: 'Tampered Title' });
    expect(forbidUpdate.status).toBe(403);

    // Student cannot read another user's history (anti-IDOR)
    const forbidIdor = await request(app)
      .get('/api/users/00000000-0000-0000-0000-000000000999/history')
      .set('Authorization', `Bearer ${studentPayload.accessToken}`);
    expect(forbidIdor.status).toBe(403);

    // Admin CAN update an experiment and invalidate cache
    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@quantumlab.edu',
      password: 'QuantumAdmin!1',
    });
    expect(adminLogin.status).toBe(200);
    const adminPayload = adminLogin.body as AuthApiPayload;

    const adminUpdate = await request(app)
      .put('/api/experiments/exp-001')
      .set('Authorization', `Bearer ${adminPayload.accessToken}`)
      .send({ title: 'Simple Pendulum' });
    expect(adminUpdate.status).toBe(200);
  });

  it('supports Simulation Architect queries and S3/local pre-signed upload tickets', async () => {
    const archRes = await request(app)
      .post('/api/experiments/architect')
      .send({ query: 'Photoelectric Effect' });
    expect(archRes.status).toBe(200);
    const archBody = archRes.body as { blueprint: ExperimentBlueprint };
    expect(archBody.blueprint.title).toContain('Photoelectric');
    expect(archBody.blueprint.equations.length).toBeGreaterThan(0);

    const guest = await request(app).post('/api/auth/guest');
    const guestPayload = guest.body as AuthApiPayload;
    const presignRes = await request(app)
      .post('/api/storage/presign')
      .set('Authorization', `Bearer ${guestPayload.accessToken}`)
      .send({
        filename: 'lab-capture.png',
        contentType: 'image/png',
        sizeBytes: 2048,
      });
    expect(presignRes.status).toBe(200);
    const ticketBody = presignRes.body as { objectKey: string };
    expect(ticketBody.objectKey).toContain('lab-assets/');
  });

  it('registers Student with classInviteCode auto-join, Educator profile fields, and forgot-password', async () => {
    const studentRes = await request(app).post('/api/auth/register').send({
      name: 'Ada Lovelace',
      email: 'ada@school.edu',
      password: 'StrongPassword!88',
      role: 'STUDENT',
      academicLevel: 'Undergraduate (B.Tech / B.Sc. / Engineering)',
      institution: 'London Physics Institute',
      classInviteCode: 'QLAB-42',
    });
    expect(studentRes.status).toBe(201);
    const studentPayload = studentRes.body as AuthApiPayload;
    expect(studentPayload.user.academicLevel).toBe('Undergraduate (B.Tech / B.Sc. / Engineering)');
    expect(studentPayload.user.institution).toBe('London Physics Institute');
    expect(studentPayload.user.joinedClassCodes).toContain('QLAB-42');

    const teacherRes = await request(app).post('/api/auth/register').send({
      titlePrefix: 'Dr.',
      name: 'Richard Feynman',
      email: 'feynman@caltech.edu',
      password: 'QuantumField!99',
      role: 'TEACHER',
      institution: 'Caltech',
      department: 'Quantum & Modern Physics',
      teachingLevel: 'Undergraduate / University',
    });
    expect(teacherRes.status).toBe(201);
    const teacherPayload = teacherRes.body as AuthApiPayload;
    expect(teacherPayload.user.role).toBe('TEACHER');
    expect(teacherPayload.user.titlePrefix).toBe('Dr.');
    expect(teacherPayload.user.department).toBe('Quantum & Modern Physics');

    const resetRes = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'feynman@caltech.edu' });
    expect(resetRes.status).toBe(200);
    const resetBody = resetRes.body as { dispatched: boolean };
    expect(resetBody.dispatched).toBe(true);
  });
});
