"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

import Logo from "@/components/Logo";
import {
  IconBuildingCheck,
  IconCheckCircle,
  IconExternal,
  IconQr,
  IconShield,
  IconSignature,
  IconXCircle,
} from "@/components/icons";
import { API_URL, api } from "@/lib/api";
import { fmtDate } from "@/lib/format";
import { useI18n } from "@/lib/i18n";

export default function VerifyPage({ params }: { params: { publicId: string } }) {
  const { publicId } = params;
  const { t } = useI18n();
  const [res, setRes] = useState<any>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    api(`/verify/${publicId}`, { auth: false })
      .then(setRes)
      .catch((e) => setErr(t(e.message)));
  }, [publicId]);

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-lg items-center justify-between px-4 py-3.5">
          <Link href="/home"><Logo /></Link>
          <span className="badge bg-brand/10 text-brand"><IconQr width={13} height={13} /> {t("client.verification")}</span>
        </div>
      </header>

      <main className="mx-auto max-w-lg px-4 py-10">
        {err && <Result ok={false} reason={err} publicId={publicId} />}
        {!err && !res && <div className="card text-center text-slate-400">{t("client.checking")}</div>}
        {res && (
          res.valid ? <ValidCard res={res} publicId={publicId} /> : <Result ok={false} reason={res.reason} publicId={publicId} status={res.status} />
        )}
      </main>
    </div>
  );
}

function ValidCard({ res, publicId }: any) {
  const { t } = useI18n();
  const [vcode, setVcode] = useState("");
  const [vcErr, setVcErr] = useState("");
  const [loading, setLoading] = useState(false);
  const ready = vcode.trim().length > 0;
  const auditHref = `/verify/${publicId}/audit?code=${encodeURIComponent(vcode.trim())}`;
  const date = fmtDate(res.approved_at);
  const [botUsername, setBotUsername] = useState("");
  useEffect(() => {
    api(`/public/config`, { auth: false }).then((c) => setBotUsername(c.bot_username || "")).catch(() => {});
  }, []);

  // Fetch the PDF so a wrong code shows a friendly message instead of raw API JSON.
  async function openPdf() {
    setVcErr("");
    if (!ready) return;
    setLoading(true);
    try {
      const r = await fetch(`${API_URL}${res.pdf_url}?code=${encodeURIComponent(vcode.trim())}`);
      if (!r.ok) {
        let detail = "";
        try { detail = (await r.json()).detail; } catch {}
        setVcErr(detail ? t(detail) : t("client.verificationFailed"));
        return;
      }
      const url = URL.createObjectURL(await r.blob());
      window.open(url, "_blank");
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
      setVcErr(t("client.verificationFailed"));
    } finally {
      setLoading(false);
    }
  }
  return (
    <div className="overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-card">
      <div className="flex items-center gap-3 bg-emerald-50 px-6 py-5">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500 text-white"><IconCheckCircle width={28} height={28} /></span>
        <div>
          <h1 className="text-lg font-bold text-emerald-800">{t("client.documentAuthentic")}</h1>
          <p className="text-xs text-emerald-600">{t("client.registeredConfirmed")}</p>
        </div>
      </div>
      <div className="divide-y divide-slate-100 px-6">
        <Row icon={<IconBuildingCheck width={18} height={18} />} label={t("client.company")} value={res.company || "—"} />
        <Row icon={<IconQr width={18} height={18} />} label="Contract ID" value={<span className="font-mono">{res.public_id}</span>} />
        <Row icon={<IconCheckCircle width={18} height={18} />} label={t("client.approvedDate")} value={date} />
        <Row icon={<IconShield width={18} height={18} />} label={t("client.statusLabel")} value={<span className="badge bg-emerald-50 text-emerald-700">ACTIVE</span>} />
        <Row icon={<IconSignature width={18} height={18} />} label={t("client.clientSignature")} value={res.client_signature_present ? t("client.present") : t("client.absent")} />
        <Row icon={<IconShield width={18} height={18} />} label={t("client.hashMatch")} value={res.hash_match ? <span className="text-emerald-600">{t("client.matches")}</span> : "—"} />
      </div>
      <div className="space-y-3 border-t border-slate-100 px-6 py-4">
        <div>
          <label className="label">{t("client.enterVerificationCode")}</label>
          <input className="input text-center text-lg tracking-[0.3em]" value={vcode} onChange={(e) => setVcode(e.target.value)} placeholder="••••" />
          <p className="hint">{t("client.verificationCodeHint")}</p>
        </div>
        {vcErr && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600">{vcErr}</div>}
        <div className="flex gap-2">
          <button onClick={openPdf} disabled={!ready || loading} className={`btn-primary flex-1 ${ready ? "" : "opacity-50"}`}><IconExternal width={16} height={16} /> {loading ? "..." : t("client.viewPdf")}</button>
          <Link href={ready ? auditHref : "#"} onClick={() => setVcErr("")} className={`btn-outline flex-1 ${ready ? "" : "pointer-events-none opacity-50"}`}>{t("client.auditReport")}</Link>
        </div>
        {botUsername && (
          <a href={`https://t.me/${botUsername}?start=${publicId}`} target="_blank" rel="noreferrer" className="btn-outline w-full justify-center">
            {t("verify.botCta")}
          </a>
        )}
      </div>
    </div>
  );
}

function Result({ ok, reason, publicId, status }: any) {
  const { t } = useI18n();
  return (
    <div className="rounded-2xl border border-red-200 bg-white shadow-card">
      <div className="flex items-center gap-3 bg-red-50 px-6 py-5">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-red-500 text-white"><IconXCircle width={28} height={28} /></span>
        <div>
          <h1 className="text-lg font-bold text-red-700">{t("client.verificationFailed")}</h1>
          <p className="text-xs text-red-500">{t("client.couldNotVerify")}</p>
        </div>
      </div>
      <div className="px-6 py-5 text-sm text-slate-600">
        <p><b>Contract ID:</b> <span className="font-mono">{publicId}</span></p>
        {reason && <p className="mt-2"><b>{t("client.reason")}</b> {reason}</p>}
        {status && <p className="mt-1"><b>{t("client.statusColon")}</b> {status}</p>}
      </div>
    </div>
  );
}

function Row({ icon, label, value }: any) {
  return (
    <div className="flex items-center gap-3 py-3.5">
      <span className="text-slate-400">{icon}</span>
      <span className="w-40 text-sm text-slate-500">{label}</span>
      <span className="flex-1 text-right text-sm font-medium text-brand-900">{value}</span>
    </div>
  );
}
