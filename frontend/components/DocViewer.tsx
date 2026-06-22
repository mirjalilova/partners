"use client";
import { useEffect, useState } from "react";

import { useI18n } from "@/lib/i18n";

// Renders contract HTML as a paper-styled document (A4 look, mirrors the PDF),
// with a fullscreen modal for a big, comfortable read before signing.
export default function DocViewer({ html, label }: { html: string; label?: string }) {
  const { t } = useI18n();
  const [full, setFull] = useState(false);

  useEffect(() => {
    if (!full) return;
    const onEsc = (e: KeyboardEvent) => { if (e.key === "Escape") setFull(false); };
    document.addEventListener("keydown", onEsc);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onEsc); document.body.style.overflow = ""; };
  }, [full]);

  const page = <div className="doc-page"><div className="doc-content" dangerouslySetInnerHTML={{ __html: html }} /></div>;

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        {label ? <p className="kicker">{label}</p> : <span />}
        <button type="button" onClick={() => setFull(true)} className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-semibold text-brand hover:bg-brand/5">
          <span className="text-sm leading-none">⛶</span> {t("client.openFull")}
        </button>
      </div>

      {/* Inline preview — paper on a soft tray */}
      <div className="max-h-[58vh] overflow-y-auto rounded-xl border border-slate-200 bg-slate-100 p-3 sm:p-5">
        {page}
      </div>

      {/* Fullscreen modal */}
      {full && (
        <div className="fixed inset-0 z-[60] flex flex-col bg-slate-900/70 backdrop-blur-sm" onClick={() => setFull(false)}>
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3 text-white">
            <span className="truncate text-sm font-medium">{label || t("client.reviewContract")}</span>
            <button type="button" onClick={() => setFull(false)} className="ml-3 shrink-0 rounded-md px-3 py-1 text-sm hover:bg-white/10">✕ {t("client.close")}</button>
          </div>
          <div className="flex-1 overflow-y-auto p-3 sm:p-8" onClick={(e) => e.stopPropagation()}>
            {page}
          </div>
        </div>
      )}
    </div>
  );
}
