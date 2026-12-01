import React, { createContext, useContext, useEffect, useState } from 'react';
import { sensoryEngine } from '../utils/sensoryEngine';

export type LabTheme = 'dark' | 'light';

interface ThemeContextValue {
  theme: LabTheme;
  isLight: boolean;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<LabTheme>(() => {
    const saved = localStorage.getItem('ql_theme');
    return saved === 'light' ? 'light' : 'dark';
  });

  useEffect(() => {
    document.body.classList.toggle('light-mode', theme === 'light');
    localStorage.setItem('ql_theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    sensoryEngine.playBreakerClack();
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  return (
    <ThemeContext.Provider value={{ theme, isLight: theme === 'light', toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export function useLabTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useLabTheme must be used inside ThemeProvider');
  }
  return ctx;
}
