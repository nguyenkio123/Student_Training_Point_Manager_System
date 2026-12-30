'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { hasRequiredPermissions } from '@/lib/rbac/permissions';
import type { AuthUserDTO } from '@/types/auth';

interface AuthContextValue {
  user: AuthUserDTO;
  permissions: string[];
  hasPermission: (required: string | readonly string[], mode?: 'all' | 'any') => boolean;
  setUser: (user: AuthUserDTO) => void;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({
  initialUser,
  children,
}: {
  initialUser: AuthUserDTO;
  children: ReactNode;
}) {
  const [user, setUser] = useState<AuthUserDTO>(initialUser);

  const hasPermission = useCallback(
    (required: string | readonly string[], mode: 'all' | 'any' = 'all') =>
      hasRequiredPermissions(user.permissions, required, mode),
    [user.permissions]
  );

  const refreshUser = useCallback(async () => {
    const res = await fetch('/api/auth/me', { cache: 'no-store' });
    if (res.status === 401 || res.status === 403) {
      window.location.assign('/login');
      return;
    }
    if (res.ok) {
      const json = await res.json();
      if (json?.data) {
        setUser(json.data);
      }
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      window.location.assign('/login');
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      permissions: user.permissions,
      hasPermission,
      setUser,
      refreshUser,
      logout,
    }),
    [user, hasPermission, refreshUser, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

export function useOptionalAuth(): AuthContextValue | null {
  return useContext(AuthContext);
}
