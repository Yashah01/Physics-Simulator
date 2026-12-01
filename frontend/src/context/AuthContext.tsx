import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { AuthUser } from '../types/auth';
import { apiRequest, setAccessToken } from '../utils/apiClient';

export interface RegisterProfilePayload {
  name: string;
  email: string;
  password: string;
  role: 'STUDENT' | 'TEACHER';
  titlePrefix?: string;
  institution?: string;
  academicLevel?: string;
  department?: string;
  teachingLevel?: string;
  classInviteCode?: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  guestId: string | null;
  lastNotice: string | null;
  clearNotice: () => void;
  continueAsGuest: () => Promise<AuthUser>;
  loginLocal: (email: string, password: string, remember?: boolean) => Promise<AuthUser>;
  registerLocal: (payload: RegisterProfilePayload) => Promise<AuthUser>;
  loginWithOAuth: (
    provider: 'google' | 'github' | 'facebook',
    email: string,
    name: string,
    role?: 'STUDENT' | 'TEACHER',
  ) => Promise<AuthUser>;
  requestPasswordReset: (email: string) => Promise<string>;
  loginWithPasskey: (credentialId: string) => Promise<AuthUser>;
  registerPasskey: (deviceLabel?: string) => Promise<string>;
  resetGuestSession: () => Promise<void>;
  logout: () => Promise<void>;
}

const GUEST_STORAGE_KEY = 'ql_guest_id';
const REMEMBER_WORKSTATION_KEY = 'ql_remember_workstation';

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [guestId, setGuestId] = useState<string | null>(() =>
    localStorage.getItem(GUEST_STORAGE_KEY),
  );
  const [loading, setLoading] = useState(true);
  const [lastNotice, setLastNotice] = useState<string | null>(null);

  const bootstrapSession = useCallback(async () => {
    try {
      const refreshed = await apiRequest<{ user: AuthUser; accessToken: string }>(
        '/api/auth/refresh',
        { method: 'POST' },
        false,
      );
      setAccessToken(refreshed.accessToken);
      setUser(refreshed.user);
      if (refreshed.user.role === 'GUEST') {
        localStorage.setItem(GUEST_STORAGE_KEY, refreshed.user.id);
        setGuestId(refreshed.user.id);
      } else {
        localStorage.removeItem(GUEST_STORAGE_KEY);
        setGuestId(null);
      }
    } catch {
      try {
        const guest = await apiRequest<{ user: AuthUser; accessToken: string }>(
          '/api/auth/guest',
          { method: 'POST' },
          false,
        );
        setAccessToken(guest.accessToken);
        setUser(guest.user);
        localStorage.setItem(GUEST_STORAGE_KEY, guest.user.id);
        setGuestId(guest.user.id);
      } catch {
        setUser(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void bootstrapSession();
  }, [bootstrapSession]);

  const applyAuthenticatedBundle = (bundle: {
    user: AuthUser;
    accessToken: string;
    mergedGuestRecords?: number;
    securityNotice?: string;
  }) => {
    setAccessToken(bundle.accessToken);
    setUser(bundle.user);
    if (bundle.user.role === 'GUEST') {
      localStorage.setItem(GUEST_STORAGE_KEY, bundle.user.id);
      setGuestId(bundle.user.id);
    } else {
      localStorage.removeItem(GUEST_STORAGE_KEY);
      setGuestId(null);
    }
    if (bundle.mergedGuestRecords && bundle.mergedGuestRecords > 0) {
      setLastNotice(
        `Merged ${bundle.mergedGuestRecords} saved guest simulation${bundle.mergedGuestRecords > 1 ? 's' : ''} into your account.`,
      );
    } else if (bundle.securityNotice) {
      setLastNotice(bundle.securityNotice);
    }
  };

  const continueAsGuest = async (): Promise<AuthUser> => {
    const res = await apiRequest<{ user: AuthUser; accessToken: string }>('/api/auth/guest', {
      method: 'POST',
    });
    applyAuthenticatedBundle(res);
    return res.user;
  };

  const loginLocal = async (
    email: string,
    password: string,
    remember = true,
  ): Promise<AuthUser> => {
    if (remember) {
      localStorage.setItem(REMEMBER_WORKSTATION_KEY, email.trim().toLowerCase());
    } else {
      localStorage.removeItem(REMEMBER_WORKSTATION_KEY);
    }
    const activeGuestId = user?.role === 'GUEST' ? user.id : (guestId ?? undefined);
    const res = await apiRequest<{
      user: AuthUser;
      accessToken: string;
      mergedGuestRecords: number;
      securityNotice?: string;
    }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, guestId: activeGuestId }),
    });
    applyAuthenticatedBundle(res);
    return res.user;
  };

  const registerLocal = async (payload: RegisterProfilePayload): Promise<AuthUser> => {
    const activeGuestId = user?.role === 'GUEST' ? user.id : (guestId ?? undefined);
    const res = await apiRequest<{
      user: AuthUser;
      accessToken: string;
      mergedGuestRecords: number;
      securityNotice?: string;
    }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ ...payload, guestId: activeGuestId }),
    });
    applyAuthenticatedBundle(res);
    return res.user;
  };

  const loginWithOAuth = async (
    provider: 'google' | 'github' | 'facebook',
    email: string,
    name: string,
    role: 'STUDENT' | 'TEACHER' = 'STUDENT',
  ): Promise<AuthUser> => {
    const activeGuestId = user?.role === 'GUEST' ? user.id : (guestId ?? undefined);
    const res = await apiRequest<{
      user: AuthUser;
      accessToken: string;
      mergedGuestRecords: number;
    }>('/api/auth/oauth/callback', {
      method: 'POST',
      body: JSON.stringify({ provider, email, name, role, guestId: activeGuestId }),
    });
    applyAuthenticatedBundle(res);
    return res.user;
  };

  const requestPasswordReset = async (email: string): Promise<string> => {
    const res = await apiRequest<{ dispatched: boolean; message: string }>(
      '/api/auth/forgot-password',
      {
        method: 'POST',
        body: JSON.stringify({ email }),
      },
    );
    return res.message;
  };

  const registerPasskey = async (deviceLabel = 'Hardware Security Key'): Promise<string> => {
    const credentialId =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? `pk_${crypto.randomUUID()}`
        : `pk_${Date.now()}`;
    const publicKey = btoa(`quantumlab_fido2_${credentialId}`);
    await apiRequest('/api/auth/passkey/register', {
      method: 'POST',
      body: JSON.stringify({ credentialId, publicKey, deviceLabel }),
    });
    localStorage.setItem('ql_passkey_id', credentialId);
    setLastNotice('FIDO2/Passkey credential registered to this browser.');
    return credentialId;
  };

  const loginWithPasskey = async (credentialId: string): Promise<AuthUser> => {
    const activeGuestId = user?.role === 'GUEST' ? user.id : (guestId ?? undefined);
    const res = await apiRequest<{
      user: AuthUser;
      accessToken: string;
      mergedGuestRecords: number;
    }>('/api/auth/passkey/login', {
      method: 'POST',
      body: JSON.stringify({ credentialId, guestId: activeGuestId }),
    });
    applyAuthenticatedBundle(res);
    return res.user;
  };

  const resetGuestSession = async (): Promise<void> => {
    await apiRequest('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
    setAccessToken(null);
    localStorage.removeItem(GUEST_STORAGE_KEY);
    localStorage.removeItem(REMEMBER_WORKSTATION_KEY);
    setGuestId(null);
    try {
      const guest = await apiRequest<{ user: AuthUser; accessToken: string }>(
        '/api/auth/guest',
        { method: 'POST' },
        false,
      );
      applyAuthenticatedBundle(guest);
      setLastNotice('Guest session reset. Clean sandbox provisioned.');
    } catch {
      setUser(null);
      setLastNotice('Local guest session cleared.');
    }
  };

  const logout = async (): Promise<void> => {
    await apiRequest('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
    setAccessToken(null);
    localStorage.removeItem(GUEST_STORAGE_KEY);
    setGuestId(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        guestId,
        lastNotice,
        clearNotice: () => setLastNotice(null),
        continueAsGuest,
        loginLocal,
        registerLocal,
        loginWithOAuth,
        requestPasswordReset,
        loginWithPasskey,
        registerPasskey,
        resetGuestSession,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
