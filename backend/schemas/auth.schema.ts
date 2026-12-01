import { z } from 'zod';

export const registerSchema = z.object({
  email: z.string().email().max(160),
  password: z.string().min(8).max(128),
  name: z.string().min(2).max(80),
  titlePrefix: z.string().max(16).optional(),
  role: z.enum(['STUDENT', 'TEACHER']).optional().default('STUDENT'),
  institution: z.string().max(160).optional(),
  academicLevel: z.string().max(120).optional(),
  department: z.string().max(120).optional(),
  teachingLevel: z.string().max(120).optional(),
  classInviteCode: z.string().max(32).optional(),
  guestId: z.string().uuid().optional(),
});

export const loginSchema = z.object({
  email: z.string().email().max(160),
  password: z.string().min(1).max(128),
  guestId: z.string().uuid().optional(),
});

export const oauthLoginSchema = z.object({
  provider: z.enum(['google', 'github', 'facebook']),
  email: z.string().email().max(160),
  name: z.string().min(1).max(80),
  role: z.enum(['STUDENT', 'TEACHER']).optional().default('STUDENT'),
  providerUserId: z.string().min(1).max(160).optional(),
  guestId: z.string().uuid().optional(),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email().max(160),
});

export const passkeyRegisterSchema = z.object({
  credentialId: z.string().min(8).max(256),
  publicKey: z.string().min(8).max(1024),
  deviceLabel: z.string().min(1).max(80).optional(),
});

export const passkeyLoginSchema = z.object({
  credentialId: z.string().min(8).max(256),
  guestId: z.string().uuid().optional(),
});

export const mergeGuestSchema = z.object({
  guestId: z.string().uuid(),
});
