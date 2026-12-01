import type { Request, Response } from 'express';
import { env } from '../config/env.js';
import {
  createGuestSession,
  dispatchPasswordReset,
  getUserProfileById,
  handleOAuthSignIn,
  loginLocalUser,
  loginWithPasskey,
  refreshAccessSession,
  registerLocalUser,
  registerPasskeyCredential,
  revokeSessionByRefreshToken,
} from '../services/auth.service.js';
import { mergeGuestAccountData } from '../services/simulation.service.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const REFRESH_COOKIE_NAME = 'ql_refresh';

function setRefreshCookie(res: Response, refreshToken: string): void {
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/api/auth',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

export const guestController = asyncHandler((req: Request, res: Response) => {
  const bundle = createGuestSession(req.ip, req.header('user-agent'));
  setRefreshCookie(res, bundle.refreshToken);
  res.status(201).json({
    user: bundle.user,
    accessToken: bundle.accessToken,
  });
});

export const registerController = asyncHandler((req: Request, res: Response) => {
  const body = req.body as {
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
  };
  const bundle = registerLocalUser({
    ...body,
    ipAddress: req.ip,
    userAgent: req.header('user-agent'),
  });
  setRefreshCookie(res, bundle.refreshToken);
  res.status(201).json({
    user: bundle.user,
    accessToken: bundle.accessToken,
    mergedGuestRecords: bundle.mergedGuestRecords,
    securityNotice: bundle.securityNotice,
  });
});

export const loginController = asyncHandler((req: Request, res: Response) => {
  const body = req.body as { email: string; password: string; guestId?: string };
  const bundle = loginLocalUser({
    ...body,
    ipAddress: req.ip,
    userAgent: req.header('user-agent'),
  });
  setRefreshCookie(res, bundle.refreshToken);
  res.json({
    user: bundle.user,
    accessToken: bundle.accessToken,
    mergedGuestRecords: bundle.mergedGuestRecords,
    securityNotice: bundle.securityNotice,
  });
});

export const oauthCallbackController = asyncHandler((req: Request, res: Response) => {
  const body = req.body as {
    provider: 'google' | 'github' | 'facebook';
    email: string;
    name: string;
    role?: 'STUDENT' | 'TEACHER';
    providerUserId?: string;
    guestId?: string;
  };
  const bundle = handleOAuthSignIn({
    ...body,
    ipAddress: req.ip,
    userAgent: req.header('user-agent'),
  });
  setRefreshCookie(res, bundle.refreshToken);
  res.json({
    user: bundle.user,
    accessToken: bundle.accessToken,
    mergedGuestRecords: bundle.mergedGuestRecords,
  });
});

export const forgotPasswordController = asyncHandler((req: Request, res: Response) => {
  const { email } = req.body as { email: string };
  const result = dispatchPasswordReset(email, req.ip);
  res.json(result);
});

export const refreshController = asyncHandler((req: Request, res: Response) => {
  const cookies = req.cookies as Record<string, string | undefined> | undefined;
  const refreshToken = cookies?.[REFRESH_COOKIE_NAME];
  if (!refreshToken) {
    throw new AppError('Refresh cookie missing', 401, 'NO_REFRESH_COOKIE');
  }
  const rotated = refreshAccessSession(refreshToken, req.ip, req.header('user-agent'));
  setRefreshCookie(res, rotated.refreshToken);
  res.json({
    user: rotated.user,
    accessToken: rotated.accessToken,
  });
});

export const logoutController = asyncHandler((req: Request, res: Response) => {
  const cookies = req.cookies as Record<string, string | undefined> | undefined;
  const refreshToken = cookies?.[REFRESH_COOKIE_NAME];
  if (refreshToken) {
    revokeSessionByRefreshToken(refreshToken);
  }
  res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/auth' });
  res.status(204).send();
});

export const meController = asyncHandler((req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError('Not authenticated', 401, 'UNAUTHORIZED');
  }
  const profile = getUserProfileById(req.user.id);
  res.json({ user: profile });
});

export const mergeGuestController = asyncHandler((req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  }
  const { guestId } = req.body as { guestId: string };
  const result = mergeGuestAccountData(guestId, req.user.id);
  res.json(result);
});

export const registerPasskeyController = asyncHandler((req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  }
  const body = req.body as { credentialId: string; publicKey: string; deviceLabel?: string };
  const saved = registerPasskeyCredential(req.user.id, body);
  res.status(201).json(saved);
});

export const loginPasskeyController = asyncHandler((req: Request, res: Response) => {
  const body = req.body as { credentialId: string; guestId?: string };
  const bundle = loginWithPasskey({
    ...body,
    ipAddress: req.ip,
    userAgent: req.header('user-agent'),
  });
  setRefreshCookie(res, bundle.refreshToken);
  res.json({
    user: bundle.user,
    accessToken: bundle.accessToken,
    mergedGuestRecords: bundle.mergedGuestRecords,
  });
});
