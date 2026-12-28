"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
} from "react";
import { dictionaries, Locale, TranslationDictionary } from "@/lib/i18n";

export type Theme = "dark" | "light";

const THEME_STORAGE_KEY = "snapscene_theme";
const LANG_STORAGE_KEY = "snapscene_lang";
const VALID_LOCALES: Locale[] = ["es", "en", "pt", "de", "fr"];

interface ThemeContextValue {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}

interface I18nContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: TranslationDictionary;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);
const I18nContext = createContext<I18nContextValue | null>(null);

function applyThemeToDocument(nextTheme: Theme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (nextTheme === "light") {
    root.classList.remove("dark");
    root.classList.add("light");
    root.style.colorScheme = "light";
  } else {
    root.classList.remove("light");
    root.classList.add("dark");
    root.style.colorScheme = "dark";
  }
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("dark");
  const [locale, setLocaleState] = useState<Locale>("es");

  // Hydrate persisted preferences on mount
  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
      if (savedTheme === "light" || savedTheme === "dark") {
        setThemeState(savedTheme);
        applyThemeToDocument(savedTheme);
      } else {
        applyThemeToDocument("dark");
      }

      const savedLang = localStorage.getItem(LANG_STORAGE_KEY) as Locale | null;
      if (savedLang && VALID_LOCALES.includes(savedLang)) {
        setLocaleState(savedLang);
        document.documentElement.lang = savedLang;
      }
    } catch {
      // Ignore storage errors (private browsing, etc.)
    }
  }, []);

  const setTheme = useCallback((nextTheme: Theme) => {
    setThemeState(nextTheme);
    applyThemeToDocument(nextTheme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: Theme = prev === "dark" ? "light" : "dark";
      applyThemeToDocument(next);
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const setLocale = useCallback((nextLocale: Locale) => {
    if (!VALID_LOCALES.includes(nextLocale)) return;
    setLocaleState(nextLocale);
    if (typeof document !== "undefined") {
      document.documentElement.lang = nextLocale;
    }
    try {
      localStorage.setItem(LANG_STORAGE_KEY, nextLocale);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const themeValue = useMemo<ThemeContextValue>(
    () => ({ theme, setTheme, toggleTheme }),
    [theme, setTheme, toggleTheme]
  );

  const i18nValue = useMemo<I18nContextValue>(
    () => ({ locale, setLocale, t: dictionaries[locale] }),
    [locale, setLocale]
  );

  return (
    <ThemeContext.Provider value={themeValue}>
      <I18nContext.Provider value={i18nValue}>{children}</I18nContext.Provider>
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within AppProviders");
  }
  return ctx;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error("useI18n must be used within AppProviders");
  }
  return ctx;
}
