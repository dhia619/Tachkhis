import React, { createContext, useContext, useEffect } from 'react';
import { Lang, Theme } from '../types';
import { getT, Translations } from '../i18n/translations';

interface AppContextValue {
  lang: Lang;
  theme: Theme;
  t: Translations;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  useEffect(() => {
    document.documentElement.lang = 'fr';
    document.documentElement.classList.remove('dark');
  }, []);

  const value: AppContextValue = {
    lang: 'fr',
    theme: 'light',
    t: getT('fr'),
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
