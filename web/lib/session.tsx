'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { apiRequest, setUnauthorizedHandler } from './api-client';

export type Role = 'admin' | 'manager';

export interface SessionUser {
  email: string;
  role: Role;
}

export type SessionStatus = 'loading' | 'authenticated' | 'anonymous';

interface SessionValue {
  status: SessionStatus;
  user: SessionUser | null;
  /** Throws ApiError when the credentials are refused. */
  login: (email: string, password: string) => Promise<void>;
  /** Throws ApiError when the API could not close the session (the cookie is still valid). */
  logout: () => Promise<void>;
}

const SessionContext = createContext<SessionValue | null>(null);

interface LoginResponse {
  // Sent for curl and Postman. The Front never reads or stores it: the
  // session is the HttpOnly cookie.
  accessToken: string;
  user: SessionUser;
}

/**
 * Keeps who is signed in, in memory only. Nothing is written to localStorage
 * or sessionStorage; after a reload the state is rebuilt from /auth/me.
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [status, setStatus] = useState<SessionStatus>('loading');

  useEffect(() => {
    let cancelled = false;
    setUnauthorizedHandler(() => {
      setUser(null);
      setStatus('anonymous');
    });
    apiRequest<SessionUser>('/auth/me')
      .then((me) => {
        if (cancelled) return;
        setUser({ email: me.email, role: me.role });
        setStatus('authenticated');
      })
      .catch(() => {
        if (cancelled) return;
        setUser(null);
        setStatus('anonymous');
      });
    return () => {
      cancelled = true;
      setUnauthorizedHandler(undefined);
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const response = await apiRequest<LoginResponse>('/auth/login', {
      method: 'POST',
      body: { username: email, password },
    });
    setUser({ email: response.user.email, role: response.user.role });
    setStatus('authenticated');
  }, []);

  const logout = useCallback(async () => {
    // Local state is dropped only once the API cleared the cookie; otherwise
    // the screen would say "signed out" while the session is still valid.
    await apiRequest('/auth/logout', { method: 'POST' });
    setUser(null);
    setStatus('anonymous');
  }, []);

  const value = useMemo(
    () => ({ status, user, login, logout }),
    [status, user, login, logout],
  );
  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value)
    throw new Error('useSession debe usarse dentro de SessionProvider');
  return value;
}
