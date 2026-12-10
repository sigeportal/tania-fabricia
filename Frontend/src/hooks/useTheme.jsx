import React, { createContext, useContext, useEffect, useState } from 'react';

const TANIA_LOGO = '/logo-atelie.jpg';

const ThemeContext = createContext();

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem('tania_fabricia_theme');
      if (saved) return saved;
      return 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('tania_fabricia_theme', theme);
    } catch (e) {
      console.warn('Erro ao salvar tema:', e);
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const isDark = theme === 'dark';

  return (
    <ThemeContext.Provider
      value={{
        theme,
        setTheme,
        toggleTheme,
        isDark,
        currentLogo: TANIA_LOGO,
        logo1: TANIA_LOGO,
        logo2: TANIA_LOGO,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    return {
      theme: 'light',
      toggleTheme: () => {},
      isDark: false,
      currentLogo: TANIA_LOGO,
      logo1: TANIA_LOGO,
      logo2: TANIA_LOGO,
    };
  }
  return context;
}
