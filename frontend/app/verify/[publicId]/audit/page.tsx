"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

import Logo from "@/components/Logo";
import { IconShield } from "@/components/icons";
import { api } from "@/lib/api";
import { fmtDateTime } from "@/lib/format";
import { useI18n } from "@/lib/i18n";

const ACTION_KEY: Record<string, string> = {
  contract_created: "client.action.contract_created",
  viewed: "client.action.viewed",
  client_signed: "client.action.client_signed",
  owner_approved: "client.action.owner_approved",
  owner_confirmed: "client.action.owner_confirmed",
  pdf_downloaded: "client.action.pdf_downloaded",
  qr_verified: "client.action.qr_verified",
  contract_revoked: "client.action.contract_revoked",
};

export default function AuditPage({ params }: { params: { publicId: string } }) {
  const { publicId } = params;
  const { t } = useI18n();
  const [logs, setLogs] = useState<any[]>([]);
  const [err, setErr] = useState("");

  useEffect(() => {
    const code = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("code") || "" : "";
    api(`/verify/${publicId}/audit?code=${encodeURIComponent(code)}`, { auth: false }).then(setLogs).catch((e) => setErr(t(e.message)));
  }, [publicId]);

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3.5">
          <Link href="/home"><Logo /></Link>
          <Link href={`/verify/${publicId}`} className="text-sm text-brand hover:underline">← {t("client.backToVerification")}</Link>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 py-8">
        <div className="mb-5 flex items-center gap-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand/10 text-brand"><IconShield width={20} height={20} /></span>
          <div>
            <h1 className="text-lg font-bold text-brand-900">{t("client.auditTrail")}</h1>
            <p className="text-xs text-slate-500 font-mono">{publicId} — {t("client.immutableLogs")}</p>
          </div>
        </div>

        {err && <div className="card text-red-600">{err}</div>}
        <div className="panel overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3">{t("client.colAction")}</th>
                <th className="px-4 py-3">{t("client.colIp")}</th>
                <th className="px-4 py-3">{t("client.colDevice")}</th>
                <th className="px-4 py-3">{t("client.colDateTime")}</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l, i) => (
                <tr key={i} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-medium text-brand-900">{ACTION_KEY[l.action] ? t(ACTION_KEY[l.action]) : l.action}</td>
                  <td className="px-4 py-3 text-slate-500">{l.ip || "—"}</td>
                  <td className="max-w-[180px] truncate px-4 py-3 text-slate-400" title={l.device || ""}>{l.device || "—"}</td>
                  <td className="px-4 py-3 text-slate-500">{fmtDateTime(l.created_at)}</td>
                </tr>
              ))}
              {logs.length === 0 && !err && <tr><td colSpan={4} className="p-4 text-center text-slate-400">{t("client.loading")}</td></tr>}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
