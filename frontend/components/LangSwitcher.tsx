"use client";
import { useState } from "react";

import { LANGS, useI18n } from "@/lib/i18n";

export default function LangSwitcher({ light = false }: { light?: boolean }) {
  const { lang, setLang } = useI18n();
  const [open, setOpen] = useState(false);
  const current = LANGS.find((l) => l.code === lang)!;

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-sm font-medium transition ${
          light ? "border-white/20 text-white hover:bg-white/10" : "border-slate-300 text-slate-700 hover:border-brand"
        }`}
      >
        <span>{current.flag}</span>
        <span className="uppercase">{current.code}</span>
      </button>
      {open && (
        <div className="absolute right-0 z-50 mt-1 w-40 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-lift">
          {LANGS.map((l) => (
            <button
              key={l.code}
              onMouseDown={() => { setLang(l.code); setOpen(false); }}
              className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-slate-50 ${
                l.code === lang ? "font-semibold text-brand" : "text-slate-700"
              }`}
            >
              <span>{l.flag}</span> {l.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
