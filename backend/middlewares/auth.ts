import type { NextFunction, Request, Response } from 'express';
import type { UserRole } from '../../frontend/src/types/auth.js';
import { AppError } from '../utils/AppError.js';
import { verifyJwt } from '../utils/crypto.js';
import { requestContext } from '../utils/logger.js';

export interface AuthenticatedUser {
  id: string;
  role: UserRole;
  name: string;
  authProvider: string;
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthenticatedUser;
  }
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.header('Authorization');
  if (authHeader?.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookieToken = (req.cookies as Record<string, string | undefined> | undefined)?.ql_access;
  return cookieToken ?? null;
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    throw new AppError('Authentication token is required', 401, 'UNAUTHORIZED');
  }
  const payload = verifyJwt(token);
  if (!payload) {
    throw new AppError('Invalid or expired access token', 401, 'TOKEN_EXPIRED');
  }
  req.user = {
    id: payload.sub,
    role: payload.role,
    name: payload.name,
    authProvider: payload.authProvider,
  };
  const store = requestContext.getStore();
  if (store) {
    store.userId = payload.sub;
  }
  next();
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (token) {
    const payload = verifyJwt(token);
    if (payload) {
      req.user = {
        id: payload.sub,
        role: payload.role,
        name: payload.name,
        authProvider: payload.authProvider,
      };
      const store = requestContext.getStore();
      if (store) {
        store.userId = payload.sub;
      }
    }
  }
  next();
}

export function requireRole(allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }
    if (!allowedRoles.includes(req.user.role)) {
      throw new AppError(
        `Role ${req.user.role} lacks permission for this operation`,
        403,
        'FORBIDDEN',
      );
    }
    next();
  };
}

// Prevents IDOR (Insecure Direct Object Reference): only the record owner or ADMIN may proceed
export function requireOwnership(paramKey = 'id') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }
    const targetOwnerId = req.params[paramKey];
    if (req.user.role !== 'ADMIN' && req.user.id !== targetOwnerId) {
      throw new AppError('Access denied to another user resource', 403, 'FORBIDDEN_IDOR');
    }
    next();
  };
}
