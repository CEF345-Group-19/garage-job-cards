import { createContext, useContext, useMemo, useState } from 'react';
import { translate } from './i18n.js';

const LANG_KEY = 'garcard_lang';
const I18nContext = createContext({
  lang: 'en',
  setLang: () => {},
  t: (k) => k,
});

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    try {
      const saved = localStorage.getItem(LANG_KEY);
      return saved === 'fr' ? 'fr' : 'en';
    } catch {
      return 'en';
    }
  });

  const setLang = (next) => {
    const clean = next === 'fr' ? 'fr' : 'en';
    setLangState(clean);
    try {
      localStorage.setItem(LANG_KEY, clean);
      document.documentElement.lang = clean;
    } catch {
      // Ignore storage errors.
    }
  };

  const value = useMemo(
    () => ({
      lang,
      setLang,
      t: (key, vars) => translate(lang, key, vars),
    }),
    [lang],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}
