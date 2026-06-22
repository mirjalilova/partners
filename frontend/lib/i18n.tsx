"use client";
import { createContext, useContext, useEffect, useState } from "react";

import { dictAdmin } from "./dict/admin";
import { dictClient } from "./dict/client";
import { dictCore } from "./dict/core";
import { dictErrors } from "./dict/errors";
import { dictMisc } from "./dict/misc";
import { dictOwner } from "./dict/owner";
import type { Lang } from "./dict/types";

export type { Lang };
export const LANGS: { code: Lang; label: string; flag: string }[] = [
  { code: "uz", label: "O'zbekcha", flag: "🇺🇿" },
  { code: "en", label: "English", flag: "🇬🇧" },
  { code: "ru", label: "Русский", flag: "🇷🇺" },
];

const DICT = { ...dictCore, ...dictAdmin, ...dictOwner, ...dictClient, ...dictMisc, ...dictErrors };

const Ctx = createContext<{ lang: Lang; setLang: (l: Lang) => void; t: (k: string) => string }>({
  lang: "uz",
  setLang: () => {},
  t: (k) => k,
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("uz");

  useEffect(() => {
    const saved = (typeof window !== "undefined" && localStorage.getItem("cf_lang")) as Lang | null;
    if (saved && LANGS.some((l) => l.code === saved)) setLangState(saved);
  }, []);

  function setLang(l: Lang) {
    setLangState(l);
    if (typeof window !== "undefined") localStorage.setItem("cf_lang", l);
  }

  function t(key: string): string {
    const entry = DICT[key];
    if (!entry) return key;
    return entry[lang] || entry.uz || key;
  }

  return <Ctx.Provider value={{ lang, setLang, t }}>{children}</Ctx.Provider>;
}

export function useI18n() {
  return useContext(Ctx);
}
