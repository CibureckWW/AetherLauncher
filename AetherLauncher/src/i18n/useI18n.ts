import { useCallback } from "react";
import { useAppStore } from "../store/useAppStore";
import { translate, type Language } from "./index";

export interface I18n {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (source: string, vars?: Record<string, string | number>) => string;
}

/** Reactive translator: components re-render when the language changes. */
export function useI18n(): I18n {
  const language = useAppStore((state) => state.language);
  const setLanguage = useAppStore((state) => state.setLanguage);
  const t = useCallback(
    (source: string, vars?: Record<string, string | number>) => translate(source, language, vars),
    [language],
  );
  return { language, setLanguage, t };
}

export type { Language };
