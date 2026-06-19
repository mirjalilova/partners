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

export default function VerifyPage({ params }: { params: { publicId: string } }) {
  const { publicId } = params;
  const [res, setRes] = useState<any>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    api(`/verify/${publicId}`, { auth: false })
      .then(setRes)
      .catch((e) => setErr(e.message));
  }, [publicId]);

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-lg items-center justify-between px-4 py-3.5">
          <Link href="/"><Logo /></Link>
          <span className="badge bg-brand/10 text-brand"><IconQr width={13} height={13} /> Verifikatsiya</span>
        </div>
      </header>

      <main className="mx-auto max-w-lg px-4 py-10">
        {err && <Result ok={false} reason={err} publicId={publicId} />}
        {!err && !res && <div className="card text-center text-slate-400">Tekshirilmoqda...</div>}
        {res && (
          res.valid ? <ValidCard res={res} publicId={publicId} /> : <Result ok={false} reason={res.reason} publicId={publicId} status={res.status} />
        )}
      </main>
    </div>
  );
}

function ValidCard({ res, publicId }: any) {
  const pdf = `${API_URL}${res.pdf_url}`;
  const date = res.approved_at ? new Date(res.approved_at).toLocaleDateString("uz-UZ") : "—";
  return (
    <div className="overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-card">
      <div className="flex items-center gap-3 bg-emerald-50 px-6 py-5">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500 text-white"><IconCheckCircle width={28} height={28} /></span>
        <div>
          <h1 className="text-lg font-bold text-emerald-800">HUJJAT HAQIQIY</h1>
          <p className="text-xs text-emerald-600">Tizimda ro'yxatdan o'tgan va tasdiqlangan</p>
        </div>
      </div>
      <div className="divide-y divide-slate-100 px-6">
        <Row icon={<IconBuildingCheck width={18} height={18} />} label="Kompaniya" value={res.company || "—"} />
        <Row icon={<IconQr width={18} height={18} />} label="Contract ID" value={<span className="font-mono">{res.public_id}</span>} />
        <Row icon={<IconCheckCircle width={18} height={18} />} label="Tasdiqlangan sana" value={date} />
        <Row icon={<IconShield width={18} height={18} />} label="Holati" value={<span className="badge bg-emerald-50 text-emerald-700">ACTIVE</span>} />
        <Row icon={<IconSignature width={18} height={18} />} label="Mijoz imzosi" value={res.client_signature_present ? "Mavjud" : "Yo'q"} />
        <Row icon={<IconShield width={18} height={18} />} label="Hash mosligi" value={res.hash_match ? <span className="text-emerald-600">✓ Mos</span> : "—"} />
      </div>
      <div className="flex gap-2 border-t border-slate-100 px-6 py-4">
        <a href={pdf} target="_blank" className="btn-primary flex-1"><IconExternal width={16} height={16} /> PDF ko'rish</a>
        <Link href={`/verify/${publicId}/audit`} className="btn-outline flex-1">Audit Report</Link>
      </div>
    </div>
  );
}

function Result({ ok, reason, publicId, status }: any) {
  return (
    <div className="rounded-2xl border border-red-200 bg-white shadow-card">
      <div className="flex items-center gap-3 bg-red-50 px-6 py-5">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-red-500 text-white"><IconXCircle width={28} height={28} /></span>
        <div>
          <h1 className="text-lg font-bold text-red-700">VERIFICATION FAILED</h1>
          <p className="text-xs text-red-500">Hujjat haqiqiyligini tasdiqlab bo'lmadi</p>
        </div>
      </div>
      <div className="px-6 py-5 text-sm text-slate-600">
        <p><b>Contract ID:</b> <span className="font-mono">{publicId}</span></p>
        {reason && <p className="mt-2"><b>Sabab:</b> {reason}</p>}
        {status && <p className="mt-1"><b>Holat:</b> {status}</p>}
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
