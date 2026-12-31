import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

const ThemeContext = createContext({ theme: 'light', toggleTheme: () => {} });
const LanguageContext = createContext({ language: 'en', setLanguage: () => {} });

export function PreferencesProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem('pawvilla-theme') || 'light'; } catch { return 'light'; }
  });
  const [language, setLanguageState] = useState(() => {
    try { return localStorage.getItem('pawvilla-language') || 'en'; } catch { return 'en'; }
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    try { localStorage.setItem('pawvilla-theme', theme); } catch {}
  }, [theme]);

  useEffect(() => {
    // Google Website Translator translates rendered text throughout public,
    // account and admin routes, including content loaded after navigation.
    window.googleTranslateElementInit = () => {
      if (!window.google?.translate?.TranslateElement) return;
      const mount = document.getElementById('google_translate_element');
      if (mount && !mount.dataset.ready) {
        new window.google.translate.TranslateElement({ pageLanguage: 'en', includedLanguages: 'en,fr', autoDisplay: false }, mount);
        mount.dataset.ready = '1';
      }
      applyGoogleLanguage(language);
    };
    if (!document.querySelector('script[data-pawvilla-translate]')) {
      const script = document.createElement('script');
      script.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
      script.async = true;
      script.dataset.pawvillaTranslate = '1';
      document.head.appendChild(script);
    } else if (window.google?.translate?.TranslateElement) {
      window.googleTranslateElementInit();
    }
  }, []);

  useEffect(() => {
    try { localStorage.setItem('pawvilla-language', language); } catch {}
    applyGoogleLanguage(language);
  }, [language]);

  const themeValue = useMemo(() => ({ theme, dark: theme === 'dark', setTheme, toggleTheme: () => setTheme(v => v === 'light' ? 'dark' : 'light') }), [theme]);
  const languageValue = useMemo(() => ({ language, setLanguage: setLanguageState }), [language]);
  return <ThemeContext.Provider value={themeValue}><LanguageContext.Provider value={languageValue}>{children}<div id="google_translate_element" className="google-translate-hidden" aria-hidden="true" /></LanguageContext.Provider></ThemeContext.Provider>;
}

function applyGoogleLanguage(language) {
  const code = language === 'fr' ? 'fr' : 'en';
  const select = document.querySelector('.goog-te-combo');
  if (select && select.value !== code) {
    select.value = code;
    select.dispatchEvent(new Event('change'));
  }
}

export const useTheme = () => useContext(ThemeContext);
export const useLanguage = () => useContext(LanguageContext);
