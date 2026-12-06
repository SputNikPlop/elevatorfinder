import en from "./en.js";
import ko from "./ko.js";

export const DEFAULT_LANGUAGE = "ko";
export const LANGUAGE_STORAGE_KEY = "naeriljari-language";

export const languages = {
  ko: { label: "한국어", messages: ko },
  en: { label: "English", messages: en },
};

function trimmedString(value) {
  return typeof value === "string" ? value.trim() : "";
}

export function supportedLanguage(value) {
  if (typeof value !== "string") return DEFAULT_LANGUAGE;
  const normalized = value.trim().toLowerCase();
  if (Object.hasOwn(languages, normalized)) return normalized;
  const base = normalized.split(/[-_]/u)[0];
  return Object.hasOwn(languages, base) ? base : DEFAULT_LANGUAGE;
}

export function suggestionName(place, language) {
  if (!place || typeof place !== "object") return "";

  const locale = supportedLanguage(language);
  const englishName = trimmedString(place.englishName);
  const koreanName = trimmedString(place.name);

  if (locale === "en" && englishName) {
    return englishName;
  }

  return koreanName || englishName;
}

export function readLanguage() {
  try {
    if (typeof localStorage === "undefined") return DEFAULT_LANGUAGE;
    return supportedLanguage(localStorage.getItem(LANGUAGE_STORAGE_KEY));
  } catch {
    return DEFAULT_LANGUAGE;
  }
}

function resolveTemplate(rawMessage, count, plurals) {
  if (typeof rawMessage === "string") return rawMessage;
  if (!rawMessage || typeof rawMessage !== "object") return "";

  const parsed = Number(count);
  const numericCount = Number.isFinite(parsed) ? parsed : 0;
  const category = plurals.select(numericCount);

  return (
    rawMessage[category] ??
    rawMessage.other ??
    Object.values(rawMessage).find((entry) => typeof entry === "string") ??
    ""
  );
}

export function createTranslator(language) {
  const locale = supportedLanguage(language);
  const { messages } = languages[locale];
  const fallback = languages[DEFAULT_LANGUAGE].messages;
  const numbers = new Intl.NumberFormat(locale);
  const plurals = new Intl.PluralRules(locale);

  return (key, values = {}, count = values?.count) => {
    const safeValues = values && typeof values === "object" ? values : {};
    const rawMessage = Object.hasOwn(messages, key)
      ? messages[key]
      : Object.hasOwn(fallback, key)
        ? fallback[key]
        : String(key ?? "");

    const template = resolveTemplate(rawMessage, count, plurals);

    return template.replace(/\{(\w+)\}/gu, (placeholder, name) => {
      const value =
        name === "count" && safeValues.count === undefined && count !== undefined
          ? count
          : safeValues[name];

      if (value === undefined || value === null) return placeholder;
      if (typeof value === "number") {
        return Number.isFinite(value) ? numbers.format(value) : placeholder;
      }
      return String(value);
    });
  };
}
