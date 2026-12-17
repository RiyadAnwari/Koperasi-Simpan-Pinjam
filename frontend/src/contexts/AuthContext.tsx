import React, { createContext, useContext, useState, useEffect } from 'react';
import { apiFetch } from '../services/api';
import { useTheme } from './ThemeContext';

export interface AuthUser {
  id_user: number;
  nama: string;
  username: string;
  peran: 'PENGURUS' | 'MANAJER';
  aktif: boolean;
  preferensi_tema?: Record<string, any> | null;
}

interface AuthContextType {
  user: AuthUser | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<AuthUser>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  login: async () => {
    throw new Error('AuthProvider not mounted');
  },
  logout: () => {},
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { applyFromServer } = useTheme();
  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const raw = localStorage.getItem('koperasi_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('koperasi_token');
    if (!token) {
      setLoading(false);
      return;
    }
    apiFetch<{ user: AuthUser }>('/auth/me')
      .then((res) => {
        setUser(res.user);
        localStorage.setItem('koperasi_user', JSON.stringify(res.user));
        if (res.user.preferensi_tema) applyFromServer(res.user.preferensi_tema);
      })
      .catch(() => {
        localStorage.removeItem('koperasi_token');
        localStorage.removeItem('koperasi_user');
        setUser(null);
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const login = async (username: string, password: string) => {
    const res = await apiFetch<{ token: string; user: AuthUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    localStorage.setItem('koperasi_token', res.token);
    localStorage.setItem('koperasi_user', JSON.stringify(res.user));
    setUser(res.user);
    if (res.user.preferensi_tema) applyFromServer(res.user.preferensi_tema);
    return res.user;
  };

  const logout = () => {
    localStorage.removeItem('koperasi_token');
    localStorage.removeItem('koperasi_user');
    setUser(null);
  };

  return <AuthContext.Provider value={{ user, loading, login, logout }}>{children}</AuthContext.Provider>;
};

export const useAuth = () => useContext(AuthContext);
