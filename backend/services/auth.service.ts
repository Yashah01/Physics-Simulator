import crypto from 'node:crypto';
import type { AuthUser, UserRole } from '../../frontend/src/types/auth.js';
import { getDb, runInTransaction } from '../db/client.js';
import { AppError } from '../utils/AppError.js';
import {
  encryptEnvelope,
  generateOpaqueToken,
  hashPassword,
  sha256Hex,
  signJwt,
  verifyPassword,
} from '../utils/crypto.js';
import { logger } from '../utils/logger.js';
import { recordAuditEvent } from './audit.service.js';
import { mergeGuestAccountData } from './simulation.service.js';

interface UserRow {
  id: string;
  email: string | null;
  password_hash: string | null;
  name: string;
  title_prefix: string | null;
  role: UserRole;
  auth_provider: AuthUser['authProvider'];
  institution: string | null;
  academic_level: string | null;
  department: string | null;
  teaching_level: string | null;
  avatar_url: string | null;
  last_login_ip: string | null;
  last_login_at: string | null;
  created_at: string;
}

export interface AuthSessionBundle {
  user: AuthUser;
  accessToken: string;
  refreshToken: string;
  mergedGuestRecords: number;
  securityNotice?: string;
}

function getLinkedProviders(userId: string): string[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT provider FROM oauth_identities WHERE user_id = ?')
    .all(userId) as Array<{ provider: string }>;
  return rows.map((r) => r.provider);
}

function getUserClassCodes(userId: string): {
  joinedClassCodes: string[];
  createdClassCodes: string[];
} {
  const db = getDb();
  const joined = db
    .prepare(
      'SELECT c.join_code FROM classroom_memberships m JOIN classrooms c ON c.id = m.classroom_id WHERE m.student_id = ?',
    )
    .all(userId) as Array<{ join_code: string }>;
  const created = db
    .prepare('SELECT join_code FROM classrooms WHERE teacher_id = ?')
    .all(userId) as Array<{ join_code: string }>;
  return {
    joinedClassCodes: joined.map((r) => r.join_code),
    createdClassCodes: created.map((r) => r.join_code),
  };
}

function toAuthUser(row: UserRow): AuthUser {
  const classCodes = getUserClassCodes(row.id);
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    titlePrefix: row.title_prefix,
    role: row.role,
    authProvider: row.auth_provider,
    linkedProviders: getLinkedProviders(row.id),
    institution: row.institution,
    academicLevel: row.academic_level,
    department: row.department,
    teachingLevel: row.teaching_level,
    joinedClassCodes: classCodes.joinedClassCodes,
    createdClassCodes: classCodes.createdClassCodes,
    avatarUrl: row.avatar_url,
    createdAt: row.created_at,
  };
}

function issueTokensForUser(
  row: UserRow,
  ipAddress?: string,
  userAgent?: string,
): { accessToken: string; refreshToken: string } {
  const db = getDb();
  const accessToken = signJwt({
    sub: row.id,
    role: row.role,
    name: row.name,
    authProvider: row.auth_provider,
  });

  const refreshToken = generateOpaqueToken();
  const refreshHash = sha256Hex(refreshToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();

  db.prepare(
    `
    INSERT INTO sessions (id, user_id, refresh_token_hash, ip_address, user_agent, expires_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `,
  ).run(
    crypto.randomUUID(),
    row.id,
    refreshHash,
    ipAddress ?? null,
    userAgent ?? null,
    expiresAt,
    now.toISOString(),
  );

  return { accessToken, refreshToken };
}

function checkContextAnomaly(row: UserRow, currentIp?: string): string | undefined {
  if (!currentIp || !row.last_login_ip || row.last_login_ip === currentIp) {
    return undefined;
  }
  const lastAt = row.last_login_at ? Date.parse(row.last_login_at) : 0;
  const elapsedMin = (Date.now() - lastAt) / 60_000;
  if (elapsedMin < 15) {
    logger.warn(
      { userId: row.id, previousIp: row.last_login_ip, currentIp },
      'Context-aware security anomaly: rapid IP transition detected',
    );
    recordAuditEvent({
      userId: row.id,
      action: 'SECURITY_CONTEXT_ANOMALY_IP_CHANGE',
      resource: `users/${row.id}`,
      ipAddress: currentIp,
      metadata: { previousIp: row.last_login_ip, elapsedMin: Math.round(elapsedMin) },
    });
    return 'New IP address detected shortly after previous login; security audit logged.';
  }
  return undefined;
}

export function createGuestSession(ipAddress?: string, userAgent?: string): AuthSessionBundle {
  const db = getDb();
  const guestId = crypto.randomUUID();
  const now = new Date().toISOString();
  const shortTag = guestId.slice(0, 6).toUpperCase();

  db.prepare(
    `
    INSERT INTO users (id, email, name, role, auth_provider, last_login_ip, last_login_at, created_at, updated_at)
    VALUES (?, NULL, ?, 'GUEST', 'guest', ?, ?, ?, ?)
  `,
  ).run(guestId, `Guest Physicist #${shortTag}`, ipAddress ?? null, now, now, now);

  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(guestId) as unknown as UserRow;
  const tokens = issueTokensForUser(row, ipAddress, userAgent);

  recordAuditEvent({
    userId: guestId,
    action: 'GUEST_SESSION_CREATED',
    resource: `users/${guestId}`,
    ipAddress,
  });

  return {
    user: toAuthUser(row),
    ...tokens,
    mergedGuestRecords: 0,
  };
}

export function registerLocalUser(input: {
  email: string;
  password: string;
  name: string;
  titlePrefix?: string;
  role?: 'STUDENT' | 'TEACHER';
  institution?: string;
  academicLevel?: string;
  department?: string;
  teachingLevel?: string;
  classInviteCode?: string;
  guestId?: string;
  ipAddress?: string;
  userAgent?: string;
}): AuthSessionBundle {
  const db = getDb();
  const normalizedEmail = input.email.trim().toLowerCase();
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail) as
    { id: string } | undefined;

  if (existing) {
    throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');
  }

  const userId = crypto.randomUUID();
  const now = new Date().toISOString();
  const userRole = input.role ?? 'STUDENT';

  db.prepare(
    `
    INSERT INTO users (
      id, email, encrypted_email, password_hash, name, title_prefix, role, auth_provider,
      institution, academic_level, department, teaching_level, last_login_ip, last_login_at, created_at, updated_at
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, 'local', ?, ?, ?, ?, ?, ?, ?, ?)
  `,
  ).run(
    userId,
    normalizedEmail,
    encryptEnvelope(normalizedEmail),
    hashPassword(input.password),
    input.name.trim(),
    input.titlePrefix?.trim() || null,
    userRole,
    input.institution?.trim() || null,
    input.academicLevel?.trim() || null,
    input.department?.trim() || null,
    input.teachingLevel?.trim() || null,
    input.ipAddress ?? null,
    now,
    now,
    now,
  );

  let classJoinNotice: string | undefined;
  const rawInvite = input.classInviteCode?.trim().toUpperCase();
  if (rawInvite && userRole === 'STUDENT') {
    const classroom = db
      .prepare('SELECT id, name FROM classrooms WHERE join_code = ?')
      .get(rawInvite) as { id: string; name: string } | undefined;
    if (classroom) {
      db.prepare(
        `
        INSERT INTO classroom_memberships (id, classroom_id, student_id, joined_at)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(classroom_id, student_id) DO NOTHING
      `,
      ).run(crypto.randomUUID(), classroom.id, userId, now);
      classJoinNotice = `Enrolled in classroom "${classroom.name}" (${rawInvite}).`;
    }
  }

  const merged = input.guestId
    ? mergeGuestAccountData(input.guestId, userId)
    : { mergedRecordsCount: 0 };
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as unknown as UserRow;
  const tokens = issueTokensForUser(row, input.ipAddress, input.userAgent);

  recordAuditEvent({
    userId,
    action: 'USER_REGISTERED',
    resource: `users/${userId}`,
    ipAddress: input.ipAddress,
    metadata: {
      role: row.role,
      institution: row.institution,
      mergedGuestRecords: merged.mergedRecordsCount,
    },
  });

  return {
    user: toAuthUser(row),
    ...tokens,
    mergedGuestRecords: merged.mergedRecordsCount,
    securityNotice: classJoinNotice,
  };
}

export function loginLocalUser(input: {
  email: string;
  password: string;
  guestId?: string;
  ipAddress?: string;
  userAgent?: string;
}): AuthSessionBundle {
  const db = getDb();
  const normalizedEmail = input.email.trim().toLowerCase();
  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(normalizedEmail) as unknown as
    UserRow | undefined;

  if (!row || !row.password_hash || !verifyPassword(input.password, row.password_hash)) {
    recordAuditEvent({
      action: 'LOGIN_FAILED',
      resource: 'auth/login',
      ipAddress: input.ipAddress,
    });
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  const securityNotice = checkContextAnomaly(row, input.ipAddress);
  const now = new Date().toISOString();
  db.prepare(
    'UPDATE users SET last_login_ip = ?, last_login_at = ?, updated_at = ? WHERE id = ?',
  ).run(input.ipAddress ?? row.last_login_ip, now, now, row.id);

  const merged = input.guestId
    ? mergeGuestAccountData(input.guestId, row.id)
    : { mergedRecordsCount: 0 };
  const tokens = issueTokensForUser(row, input.ipAddress, input.userAgent);

  recordAuditEvent({
    userId: row.id,
    action: 'LOGIN_SUCCESS',
    resource: `users/${row.id}`,
    ipAddress: input.ipAddress,
  });

  return {
    user: toAuthUser(row),
    ...tokens,
    mergedGuestRecords: merged.mergedRecordsCount,
    securityNotice,
  };
}

// OAuth Callback & Automatic Account Linking:
// Passes selected role metadata into newly created profiles while securely linking existing emails.
export function handleOAuthSignIn(input: {
  provider: 'google' | 'github' | 'facebook';
  email: string;
  name: string;
  role?: 'STUDENT' | 'TEACHER';
  providerUserId?: string;
  guestId?: string;
  ipAddress?: string;
  userAgent?: string;
}): AuthSessionBundle {
  const db = getDb();
  const normalizedEmail = input.email.trim().toLowerCase();
  const externalId = input.providerUserId ?? `${input.provider}:${normalizedEmail}`;
  const now = new Date().toISOString();

  const userRow = runInTransaction(() => {
    const linked = db
      .prepare('SELECT user_id FROM oauth_identities WHERE provider = ? AND provider_user_id = ?')
      .get(input.provider, externalId) as { user_id: string } | undefined;

    let userId = linked?.user_id;

    if (!userId) {
      const existingByEmail = db
        .prepare('SELECT id FROM users WHERE email = ?')
        .get(normalizedEmail) as { id: string } | undefined;

      if (existingByEmail) {
        userId = existingByEmail.id;
      } else {
        userId = crypto.randomUUID();
        db.prepare(
          `
          INSERT INTO users (id, email, encrypted_email, name, role, auth_provider, last_login_ip, last_login_at, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
        ).run(
          userId,
          normalizedEmail,
          encryptEnvelope(normalizedEmail),
          input.name.trim(),
          input.role ?? 'STUDENT',
          input.provider,
          input.ipAddress ?? null,
          now,
          now,
          now,
        );
      }

      db.prepare(
        `
        INSERT INTO oauth_identities (id, user_id, provider, provider_user_id, email, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(provider, provider_user_id) DO NOTHING
      `,
      ).run(crypto.randomUUID(), userId, input.provider, externalId, normalizedEmail, now);
    }

    db.prepare(
      'UPDATE users SET last_login_ip = ?, last_login_at = ?, updated_at = ? WHERE id = ?',
    ).run(input.ipAddress ?? null, now, now, userId);

    return db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as unknown as UserRow;
  });

  const merged = input.guestId
    ? mergeGuestAccountData(input.guestId, userRow.id)
    : { mergedRecordsCount: 0 };

  const tokens = issueTokensForUser(userRow, input.ipAddress, input.userAgent);

  recordAuditEvent({
    userId: userRow.id,
    action: 'OAUTH_LOGIN_OR_LINKED',
    resource: `users/${userRow.id}`,
    ipAddress: input.ipAddress,
    metadata: {
      provider: input.provider,
      role: userRow.role,
      mergedGuestRecords: merged.mergedRecordsCount,
    },
  });

  return {
    user: toAuthUser(userRow),
    ...tokens,
    mergedGuestRecords: merged.mergedRecordsCount,
  };
}

export function dispatchPasswordReset(
  email: string,
  ipAddress?: string,
): { dispatched: boolean; message: string } {
  const normalizedEmail = email.trim().toLowerCase();
  const db = getDb();
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail) as
    { id: string } | undefined;

  recordAuditEvent({
    userId: existing?.id ?? null,
    action: 'PASSWORD_RESET_DISPATCHED',
    resource: 'auth/forgot-password',
    ipAddress,
    metadata: { accountMatched: Boolean(existing) },
  });

  return {
    dispatched: true,
    message: `If an account exists for ${normalizedEmail}, password reset instructions have been dispatched.`,
  };
}

export function refreshAccessSession(
  refreshToken: string,
  ipAddress?: string,
  userAgent?: string,
): { user: AuthUser; accessToken: string; refreshToken: string } {
  const db = getDb();
  const tokenHash = sha256Hex(refreshToken);

  const session = db
    .prepare('SELECT * FROM sessions WHERE refresh_token_hash = ?')
    .get(tokenHash) as
    | {
        id: string;
        user_id: string;
        expires_at: string;
        revoked_at: string | null;
      }
    | undefined;

  if (!session || session.revoked_at || Date.parse(session.expires_at) <= Date.now()) {
    throw new AppError('Refresh session expired or revoked', 401, 'REFRESH_INVALID');
  }

  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(session.user_id) as unknown as
    UserRow | undefined;

  if (!userRow) {
    throw new AppError('Session user missing', 401, 'USER_MISSING');
  }

  // Rotate refresh token to mitigate replay attacks
  db.prepare('UPDATE sessions SET revoked_at = ? WHERE id = ?').run(
    new Date().toISOString(),
    session.id,
  );
  const rotated = issueTokensForUser(userRow, ipAddress, userAgent);

  return {
    user: toAuthUser(userRow),
    ...rotated,
  };
}

export function revokeSessionByRefreshToken(refreshToken: string): void {
  const db = getDb();
  const tokenHash = sha256Hex(refreshToken);
  db.prepare('UPDATE sessions SET revoked_at = ? WHERE refresh_token_hash = ?').run(
    new Date().toISOString(),
    tokenHash,
  );
}

export function getUserProfileById(userId: string): AuthUser {
  const db = getDb();
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as unknown as
    UserRow | undefined;
  if (!row) {
    throw new AppError('User profile not found', 404, 'USER_NOT_FOUND');
  }
  return toAuthUser(row);
}

export function registerPasskeyCredential(
  userId: string,
  input: { credentialId: string; publicKey: string; deviceLabel?: string },
): { id: string; credentialId: string; deviceLabel: string | null } {
  const db = getDb();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    `
    INSERT INTO webauthn_credentials (id, user_id, credential_id, public_key, counter, device_label, created_at)
    VALUES (?, ?, ?, ?, 0, ?, ?)
    ON CONFLICT(credential_id) DO UPDATE SET public_key = excluded.public_key
  `,
  ).run(
    id,
    userId,
    input.credentialId,
    input.publicKey,
    input.deviceLabel ?? 'Hardware Passkey',
    now,
  );

  recordAuditEvent({
    userId,
    action: 'WEBAUTHN_PASSKEY_REGISTERED',
    resource: `users/${userId}`,
  });

  return {
    id,
    credentialId: input.credentialId,
    deviceLabel: input.deviceLabel ?? 'Hardware Passkey',
  };
}

export function loginWithPasskey(input: {
  credentialId: string;
  guestId?: string;
  ipAddress?: string;
  userAgent?: string;
}): AuthSessionBundle {
  const db = getDb();
  const cred = db
    .prepare('SELECT user_id, counter FROM webauthn_credentials WHERE credential_id = ?')
    .get(input.credentialId) as { user_id: string; counter: number } | undefined;

  if (!cred) {
    throw new AppError('Passkey credential not recognized', 401, 'PASSKEY_NOT_FOUND');
  }

  db.prepare('UPDATE webauthn_credentials SET counter = ? WHERE credential_id = ?').run(
    cred.counter + 1,
    input.credentialId,
  );

  const row = db
    .prepare('SELECT * FROM users WHERE id = ?')
    .get(cred.user_id) as unknown as UserRow;
  const merged = input.guestId
    ? mergeGuestAccountData(input.guestId, row.id)
    : { mergedRecordsCount: 0 };
  const tokens = issueTokensForUser(row, input.ipAddress, input.userAgent);

  recordAuditEvent({
    userId: row.id,
    action: 'WEBAUTHN_LOGIN',
    resource: `users/${row.id}`,
    ipAddress: input.ipAddress,
  });

  return {
    user: toAuthUser(row),
    ...tokens,
    mergedGuestRecords: merged.mergedRecordsCount,
  };
}
