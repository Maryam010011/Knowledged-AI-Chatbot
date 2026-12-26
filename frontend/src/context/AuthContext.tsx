import React, { createContext, useCallback, useEffect, useState } from 'react';
import { apiRequest, getStoredToken, setStoredToken } from '../lib/api';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string | null;
  role: 'admin' | 'member';
  organizationId: string | null;
  organization?: {
    id: string;
    name: string;
    inviteCode: string;
  };
}

interface AuthContextValue {
  user: AuthUser | null;
  inviteStatus: string | null;
  loading: boolean;
  setSession: (token: string, user: AuthUser, inviteStatus?: string | null) => void;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [inviteStatus, setInviteStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setInviteStatus(null);
      setLoading(false);
      return;
    }

    try {
      const data = await apiRequest<{ user: AuthUser; inviteStatus: string | null }>(
        '/auth/me',
      );
      setUser(data.user);
      setInviteStatus(data.inviteStatus);
    } catch {
      setStoredToken(null);
      setUser(null);
      setInviteStatus(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const setSession = useCallback(
    (token: string, nextUser: AuthUser, nextInviteStatus: string | null = null) => {
      setStoredToken(token);
      setUser(nextUser);
      setInviteStatus(nextInviteStatus);
      setLoading(false);
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // ignore network errors on logout
    } finally {
      setStoredToken(null);
      setUser(null);
      setInviteStatus(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, inviteStatus, loading, setSession, refreshUser, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}
