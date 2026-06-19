"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

import Logo from "@/components/Logo";
import { IconShield } from "@/components/icons";
import { api } from "@/lib/api";

const ACTION_LABEL: Record<string, string> = {
  contract_created: "Shartnoma yaratildi",
  viewed: "Mijoz havolani ochdi",
  client_signed: "Mijoz imzoladi",
  owner_approved: "Kompaniya tasdiqladi",
  owner_confirmed: "Kompaniya tasdiqladi",
  pdf_downloaded: "PDF yuklandi",
  qr_verified: "QR tekshirildi",
  contract_revoked: "Shartnoma bekor qilindi",
};

export default function AuditPage({ params }: { params: { publicId: string } }) {
  const { publicId } = params;
  const [logs, setLogs] = useState<any[]>([]);
  const [err, setErr] = useState("");

  useEffect(() => {
    api(`/verify/${publicId}/audit`, { auth: false }).then(setLogs).catch((e) => setErr(e.message));
  }, [publicId]);

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3.5">
          <Link href="/"><Logo /></Link>
          <Link href={`/verify/${publicId}`} className="text-sm text-brand hover:underline">← Verifikatsiya</Link>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 py-8">
        <div className="mb-5 flex items-center gap-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand/10 text-brand"><IconShield width={20} height={20} /></span>
          <div>
            <h1 className="text-lg font-bold text-brand-900">Audit Trail</h1>
            <p className="text-xs text-slate-500 font-mono">{publicId} — o'zgartirib bo'lmaydigan loglar</p>
          </div>
        </div>

        {err && <div className="card text-red-600">{err}</div>}
        <div className="panel overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3">Harakat</th>
                <th className="px-4 py-3">IP</th>
                <th className="px-4 py-3">Qurilma</th>
                <th className="px-4 py-3">Sana va vaqt</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l, i) => (
                <tr key={i} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-medium text-brand-900">{ACTION_LABEL[l.action] || l.action}</td>
                  <td className="px-4 py-3 text-slate-500">{l.ip || "—"}</td>
                  <td className="max-w-[180px] truncate px-4 py-3 text-slate-400" title={l.device || ""}>{l.device || "—"}</td>
                  <td className="px-4 py-3 text-slate-500">{new Date(l.created_at).toLocaleString("uz-UZ")}</td>
                </tr>
              ))}
              {logs.length === 0 && !err && <tr><td colSpan={4} className="p-4 text-center text-slate-400">Yuklanmoqda...</td></tr>}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
