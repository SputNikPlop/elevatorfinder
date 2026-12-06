import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  createTranslator,
  DEFAULT_LANGUAGE,
  LANGUAGE_STORAGE_KEY,
  readLanguage,
  supportedLanguage,
} from "./messages.js";

const LanguageContext = createContext({
  language: DEFAULT_LANGUAGE,
  setLanguage: () => {},
  t: createTranslator(DEFAULT_LANGUAGE),
});

function matchSupportedTag(tag) {
  if (typeof tag !== "string") return null;
  const trimmed = tag.trim().toLowerCase();
  if (!trimmed) return null;

  const matched = supportedLanguage(trimmed);
  const base = trimmed.split(/[-_]/u)[0];
  return matched === trimmed || matched === base ? matched : null;
}

function detectBrowserLanguage() {
  if (typeof navigator === "undefined") return null;

  const candidates =
    Array.isArray(navigator.languages) && navigator.languages.length > 0
      ? navigator.languages
      : [navigator.language];

  for (const candidate of candidates) {
    const matched = matchSupportedTag(candidate);
    if (matched) return matched;
  }

  return null;
}

function readSavedLanguage() {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (raw === null || raw.trim() === "") return null;
    return matchSupportedTag(raw) ?? supportedLanguage(raw);
  } catch {
    return null;
  }
}

export function detectInitialLanguage() {
  return (
    detectBrowserLanguage() ??
    readSavedLanguage() ??
    readLanguage() ??
    DEFAULT_LANGUAGE
  );
}

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(detectInitialLanguage);

  const setLanguage = useCallback((next) => {
    const normalized = supportedLanguage(next);
    setLanguageState(normalized);
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(LANGUAGE_STORAGE_KEY, normalized);
      }
    } catch {
      // The selected language still applies for this session.
    }
  }, []);

  const t = useMemo(() => createTranslator(language), [language]);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = language;
      document.title = t("app.title");
    }
  }, [language, t]);

  const value = useMemo(
    () => ({
      language,
      t,
      setLanguage,
    }),
    [language, t, setLanguage]
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
