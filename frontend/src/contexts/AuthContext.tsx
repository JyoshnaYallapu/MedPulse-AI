import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getApiToken, setApiToken } from '../services/api';
import { authService } from '../services/hospitalService';
import type { User } from '../types';
import { useToast } from './ToastContext';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string, role?: string) => Promise<User>;
  register: (payload: {
    full_name: string;
    email: string;
    password: string;
    phone?: string;
    date_of_birth?: string;
    gender?: string;
    blood_group?: string;
  }) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const { showToast } = useToast();

  const refreshUser = useCallback(async () => {
    const token = getApiToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await authService.me();
      setUser(me);
    } catch {
      setApiToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    const handler = () => {
      setUser(null);
      showToast('Your session has expired. Please sign in again.', 'info');
    };
    window.addEventListener('medicare:session-expired', handler);
    return () => window.removeEventListener('medicare:session-expired', handler);
  }, [showToast]);

  const login = async (email: string, password: string, role?: string) => {
    const data = await authService.login(email, password, role);
    setApiToken(data.access_token);
    setUser(data.user);
    return data.user;
  };

  const register = async (payload: {
    full_name: string;
    email: string;
    password: string;
    phone?: string;
    date_of_birth?: string;
    gender?: string;
    blood_group?: string;
  }) => {
    const data = await authService.register(payload);
    setApiToken(data.access_token);
    setUser(data.user);
    return data.user;
  };

  const logout = async () => {
    try {
      if (getApiToken()) {
        await authService.logout();
      }
    } catch {
      // ignore network error on logout
    } finally {
      setApiToken(null);
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
