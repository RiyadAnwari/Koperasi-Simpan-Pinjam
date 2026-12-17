import React, { createContext, useContext, useState, useEffect } from 'react';
import { apiFetch } from '../services/api';

export interface ThemePreferences {
  primaryColor: string;
  sidebarColor: string;
  accentColor: string;
  mode: 'light' | 'dark';
  sidebarSize: 'compact' | 'normal' | 'wide';
  tableDensity: 'compact' | 'normal' | 'relaxed';
  tableStriped: boolean;
  fontSize: 'sm' | 'base' | 'lg';
}

export const DEFAULT_THEME: ThemePreferences = {
  primaryColor: '#17345e',
  sidebarColor: '#102544',
  accentColor: '#059669',
  mode: 'light',
  sidebarSize: 'normal',
  tableDensity: 'normal',
  tableStriped: true,
  fontSize: 'base',
};

interface ThemeContextType {
  theme: ThemePreferences;
  updateTheme: (partial: Partial<ThemePreferences>, persistRemote?: boolean) => void;
  applyFromServer: (prefs: Partial<ThemePreferences> | null | undefined) => void;
  resetTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType>({
  theme: DEFAULT_THEME,
  updateTheme: () => {},
  applyFromServer: () => {},
  resetTheme: () => {},
});

const STORAGE_KEY = 'koperasi_theme_prefs';

function applyCssVars(t: ThemePreferences) {
  const root = document.documentElement;
  root.style.setProperty('--color-primary', t.primaryColor);
  root.style.setProperty('--color-sidebar', t.sidebarColor);
  root.style.setProperty('--color-accent', t.accentColor);
  root.style.setProperty(
    '--app-font-size',
    t.fontSize === 'sm' ? '13px' : t.fontSize === 'lg' ? '15.5px' : '14px'
  );
  if (t.mode === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<ThemePreferences>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return { ...DEFAULT_THEME, ...JSON.parse(saved) };
    } catch {
      // ignore
    }
    return DEFAULT_THEME;
  });

  useEffect(() => {
    applyCssVars(theme);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(theme));
    } catch {
      // ignore
    }
  }, [theme]);

  const updateTheme = (partial: Partial<ThemePreferences>, persistRemote = false) => {
    setTheme((prev) => {
      const next = { ...prev, ...partial };
      if (persistRemote && localStorage.getItem('koperasi_token')) {
        apiFetch('/auth/preferences', {
          method: 'PUT',
          body: JSON.stringify({ preferensi_tema: next }),
        }).catch(() => {});
      }
      return next;
    });
  };

  const applyFromServer = (prefs: Partial<ThemePreferences> | null | undefined) => {
    if (!prefs) return;
    setTheme((prev) => ({ ...prev, ...prefs }));
  };

  const resetTheme = () => {
    updateTheme(DEFAULT_THEME, true);
  };

  return (
    <ThemeContext.Provider value={{ theme, updateTheme, applyFromServer, resetTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
