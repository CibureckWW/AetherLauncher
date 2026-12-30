// Lightweight, dependency-free localization.
//
// Source strings in the UI are kept in the language they were written in
// (English for most screens, Russian for the account/friends/settings panels).
// Each dictionary maps a source string to the other language, so a missing
// entry simply falls back to the source instead of breaking the screen.

import { ru as coreRu, en as coreEn } from "./core";
import { ru as authRu, en as authEn } from "./auth";
import { ru as friendsRu, en as friendsEn } from "./friends";
import { ru as settingsRu, en as settingsEn } from "./settings";
import { ru as catalogRu, en as catalogEn } from "./catalog";
import { ru as profileRu, en as profileEn } from "./profile";

export type Language = "ru" | "en";

export const LANGUAGES: Array<{ id: Language; label: string; short: string }> = [
  { id: "ru", label: "Русский", short: "RU" },
  { id: "en", label: "English", short: "EN" },
];

export const DEFAULT_LANGUAGE: Language = "ru";

const RU: Record<string, string> = {
  ...coreRu,
  ...authRu,
  ...friendsRu,
  ...settingsRu,
  ...catalogRu,
  ...profileRu,
};

const EN: Record<string, string> = {
  ...coreEn,
  ...authEn,
  ...friendsEn,
  ...settingsEn,
  ...catalogEn,
  ...profileEn,
};

let currentLanguage: Language = DEFAULT_LANGUAGE;

export function setCurrentLanguage(language: Language): void {
  currentLanguage = language;
  if (typeof document !== "undefined") {
    document.documentElement.lang = language === "ru" ? "ru" : "en";
  }
}

export function getCurrentLanguage(): Language {
  return currentLanguage;
}

export function translate(
  source: string,
  language: Language = currentLanguage,
  vars?: Record<string, string | number>,
): string {
  const table = language === "ru" ? RU : EN;
  let out = table[source] ?? source;
  if (vars) {
    for (const [key, value] of Object.entries(vars)) {
      out = out.split(`{${key}}`).join(String(value));
    }
  }
  return out;
}

/** Translate using the language currently active for non-React code. */
export function tx(source: string, vars?: Record<string, string | number>): string {
  return translate(source, currentLanguage, vars);
}

/** Merge additional (lazily defined) entries, used by page-specific modules. */
export function registerMessages(language: Language, messages: Record<string, string>): void {
  Object.assign(language === "ru" ? RU : EN, messages);
}
