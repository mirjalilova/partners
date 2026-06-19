"use client";
import { useEffect, useState } from "react";

import Logo from "@/components/Logo";
import SignaturePad from "@/components/SignaturePad";
import { IconCheckCircle, IconFile, IconShield, IconSignature } from "@/components/icons";
import { api } from "@/lib/api";

type Step = "form" | "otp" | "sign" | "done";
const STEPS: { key: Step; label: string }[] = [
  { key: "form", label: "Ma'lumot" },
  { key: "otp", label: "Tasdiqlash" },
  { key: "sign", label: "Imzo" },
];

export default function SignPage({ params }: { params: { token: string } }) {
  const { token } = params;
  const [view, setView] = useState<any | null>(null);
  const [loadErr, setLoadErr] = useState("");
  const [step, setStep] = useState<Step>("form");
  const [err, setErr] = useState("");

  const [values, setValues] = useState<Record<string, string>>({});
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [signature, setSignature] = useState<string | null>(null);
  const [agree, setAgree] = useState(false);
  const [code, setCode] = useState("");
  const [mockCode, setMockCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api(`/sign/${token}`, { auth: false })
      .then((v) => { setView(v); if (["client_signed", "owner_confirmed", "completed"].includes(v.status)) setStep("done"); })
      .catch((e) => setLoadErr(e.message));
  }, [token]);

  async function requestOtp() {
    setErr("");
    if (!name || !phone) return setErr("Ism va telefon majburiy");
    if (!agree) return setErr("Avval elektron imzo kelishuvini tasdiqlang");
    setBusy(true);
    try {
      const r = await api(`/sign/${token}/otp/request`, { method: "POST", auth: false, body: { phone } });
      setMockCode(r.mock_code);
      setStep("otp");
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  async function verifyOtp() {
    setErr(""); setBusy(true);
    try {
      await api(`/sign/${token}/otp/verify`, { method: "POST", auth: false, body: { phone, code } });
      setStep("sign");
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  async function submit() {
    setErr("");
    if (!signature) return setErr("Iltimos, imzo qo'ying");
    setBusy(true);
    try {
      // The built-in F.I.O./phone fields are the client_name/client_phone variables
      const merged = { ...values, client_name: name, client_phone: phone };
      await api(`/sign/${token}/submit`, { method: "POST", auth: false, body: { client_name: name, client_phone: phone, client_values: merged, signature_image: signature } });
      setStep("done");
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }

  // F.I.O. and phone are already collected by the built-in fields above —
  // hide their template variables so they aren't asked twice.
  const BUILTIN_KEYS = ["client_name", "client_phone"];
  const extraClientVars = (view?.client_variables || []).filter((v: any) => !BUILTIN_KEYS.includes(v.key));

  if (loadErr) return <Shell><div className="card text-center"><p className="text-red-600">{loadErr}</p></div></Shell>;
  if (!view) return <Shell><div className="card animate-pulse text-center text-slate-400">Yuklanmoqda...</div></Shell>;

  const activeIdx = STEPS.findIndex((s) => s.key === step);

  return (
    <Shell title={view.template_title}>
      {step !== "done" && (
        <div className="mb-6 flex items-center gap-2">
          {STEPS.map((s, i) => (
            <div key={s.key} className="flex flex-1 items-center gap-2">
              <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${i < activeIdx ? "bg-emerald-500 text-white" : i === activeIdx ? "bg-brand text-white" : "bg-slate-200 text-slate-400"}`}>
                {i < activeIdx ? "✓" : i + 1}
              </div>
              <span className={`text-xs font-medium ${i <= activeIdx ? "text-brand-900" : "text-slate-400"}`}>{s.label}</span>
              {i < STEPS.length - 1 && <span className={`h-px flex-1 ${i < activeIdx ? "bg-emerald-400" : "bg-slate-200"}`} />}
            </div>
          ))}
        </div>
      )}

      {step === "done" && (
        <div className="card text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600"><IconCheckCircle width={32} height={32} /></span>
          <h2 className="mt-4 text-xl font-bold text-brand-900">Imzoingiz qabul qilindi</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-slate-500">
            Endi biznes egasi shartnomani tasdiqlaydi. Yakuniy PDF tayyor bo'lgach sizga yuboriladi.
          </p>
        </div>
      )}

      {step === "form" && (
        <div className="card space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label">F.I.O.</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Familiya Ism" /></div>
            <div><label className="label">Telefon raqam</label><input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+998..." /></div>
          </div>
          {extraClientVars.map((v: any) => (
            <div key={v.key}>
              <label className="label">{v.label}</label>
              <input
                type={v.type === "date" ? "date" : "text"}
                className="input"
                value={values[v.key] || ""}
                onChange={(e) => setValues({ ...values, [v.key]: e.target.value })}
              />
            </div>
          ))}

          <label className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-4 w-4 accent-brand" />
            <span>"Elektron imzo to'g'risida"gi qonun asosida ushbu hujjatni elektron imzolashga va ma'lumotlarim qayta ishlanishiga roziman.</span>
          </label>

          {err && <ErrBox>{err}</ErrBox>}
          <button onClick={requestOtp} disabled={busy} className="btn-primary w-full py-3">{busy ? "..." : "Davom etish — SMS kod"}</button>
        </div>
      )}

      {step === "otp" && (
        <div className="card space-y-4">
          <div className="flex items-center gap-2 text-sm text-slate-600"><IconShield width={18} height={18} className="text-brand" /> {phone} raqamiga yuborilgan kodni kiriting.</div>
          {mockCode && <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700">Demo rejimi — kod: <b>{mockCode}</b> (yoki <b>000000</b>)</div>}
          <input className="input text-center text-lg tracking-[0.5em]" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} placeholder="••••••" />
          {err && <ErrBox>{err}</ErrBox>}
          <div className="flex gap-2">
            <button onClick={() => setStep("form")} className="btn-outline">Orqaga</button>
            <button onClick={verifyOtp} disabled={busy} className="btn-primary flex-1">{busy ? "..." : "Tasdiqlash"}</button>
          </div>
        </div>
      )}

      {step === "sign" && (
        <div className="card space-y-4">
          <div className="flex items-center gap-2 text-sm font-medium text-slate-700"><IconSignature width={18} height={18} className="text-brand" /> Imzoingizni chizing</div>
          <SignaturePad onChange={setSignature} />
          {err && <ErrBox>{err}</ErrBox>}
          <div className="flex gap-2">
            <button onClick={() => setStep("otp")} className="btn-outline">Orqaga</button>
            <button onClick={submit} disabled={busy} className="btn-primary flex-1 py-3">{busy ? "Yuborilmoqda..." : "Imzolash va yuborish"}</button>
          </div>
        </div>
      )}
    </Shell>
  );
}

function Shell({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-lg items-center justify-between px-4 py-3.5">
          <Logo />
          <span className="badge bg-brand/10 text-brand"><IconShield width={13} height={13} /> Xavfsiz</span>
        </div>
      </header>
      <main className="mx-auto max-w-lg px-4 py-8">
        {title && (
          <div className="mb-5 flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand"><IconFile width={22} height={22} /></span>
            <div>
              <p className="kicker">Shartnoma</p>
              <h1 className="text-xl font-bold text-brand-900">{title}</h1>
            </div>
          </div>
        )}
        {children}
        <p className="mt-6 text-center text-xs text-slate-400">Contract Flow orqali himoyalangan · ma'lumotlaringiz shifrlanadi</p>
      </main>
    </div>
  );
}

function ErrBox({ children }: { children: React.ReactNode }) {
  return <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600">{children}</div>;
}
