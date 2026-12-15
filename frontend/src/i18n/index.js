import az from "./az.json";
import en from "./en.json";
import ru from "./ru.json";

export const languages = { az: "Azərbaycan dili", en: "English", ru: "Русский" };
const messages = { az, en, ru };
const locales = { az: "az-AZ", en: "en-GB", ru: "ru-RU" };

function savedLanguage() {
  try {
    const saved = localStorage.getItem("cray-language");
    if (Object.hasOwn(languages, saved)) return saved;
  } catch {
    // Storage may be unavailable in a private window.
  }
  return "az";
}

export let language = savedLanguage();
document.documentElement.lang = language;

export function changeLanguage(next) {
  if (!Object.hasOwn(languages, next)) return;
  language = next;
  document.documentElement.lang = next;
  try {
    localStorage.setItem("cray-language", next);
  } catch {
    // The language still applies to the current tab.
  }
}

export function locale() {
  return locales[language];
}

// Azerbaijani UI copy doubles as the fallback for missing translations.
export function t(key, values) {
  const dictionary = messages[language];
  const text = Object.hasOwn(dictionary, key) ? dictionary[key] : key;
  return values ? text.replace(/\{(\w+)\}/g, (token, name) => values[name] ?? token) : text;
}

export function amount(value) {
  return Number(value || 0).toLocaleString(locale(), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function calendarDate(value) {
  if (!value) return "—";
  return new Date(value + "T00:00:00Z").toLocaleDateString(locale(), {
    timeZone: "UTC", year: "numeric", month: "2-digit", day: "2-digit",
  });
}

export function countLabel(key, count) {
  const category = new Intl.PluralRules(locale()).select(count);
  const variant = key + "." + category;
  const noun = Object.hasOwn(messages[language], variant) ? t(variant) : t(key);
  return count.toLocaleString(locale()) + " " + noun;
}
