"use client";
import { useEffect, useState } from "react";

import DateInput from "@/components/DateInput";
import DocViewer from "@/components/DocViewer";
import Logo from "@/components/Logo";
import SignaturePad from "@/components/SignaturePad";
import { IconCheckCircle, IconFile, IconShield, IconSignature } from "@/components/icons";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { STD_FIELD_KEYS } from "@/lib/fieldLabels";
import { UZ_REGIONS } from "@/lib/uzbekistan";

type Step = "form" | "otp" | "sign" | "done";
const STEPS: { key: Step; labelKey: string }[] = [
  { key: "form", labelKey: "client.stepInfo" },
  { key: "otp", labelKey: "client.stepVerify" },
  { key: "sign", labelKey: "client.stepSign" },
];

export default function SignPage({ params }: { params: { token: string } }) {
  const { token } = params;
  const { t } = useI18n();
  const [view, setView] = useState<any | null>(null);
  const [loadErr, setLoadErr] = useState("");
  const [step, setStep] = useState<Step>("form");
  const [err, setErr] = useState("");

  const [values, setValues] = useState<Record<string, string>>({});
  const [ism, setIsm] = useState("");
  const [familiya, setFamiliya] = useState("");
  const [sharif, setSharif] = useState("");
  const [phoneDigits, setPhoneDigits] = useState("");
  const [addr, setAddr] = useState({ region: "", district: "", street: "", house: "", apartment: "" });
  const [signature, setSignature] = useState<string | null>(null);
  const [agree, setAgree] = useState(false);
  const [code, setCode] = useState("");
  const [mockCode, setMockCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [accessInput, setAccessInput] = useState("");
  const [previewHtml, setPreviewHtml] = useState("");

  const phone = phoneDigits ? `+998${phoneDigits}` : "";
  const fullName = [familiya, ism, sharif].map((s) => s.trim()).filter(Boolean).join(" ");
  const fullAddress = [addr.region, addr.district, addr.street.trim(), addr.house.trim() && `uy ${addr.house.trim()}`, addr.apartment.trim() && `xonadon ${addr.apartment.trim()}`].filter(Boolean).join(", ");
  const districts = UZ_REGIONS.find((r) => r.region === addr.region)?.districts || [];
  // Hide the structured keys from the template-driven extra fields (they're collected above)
  const STRUCTURED = ["client_name", "client_phone", "client_address", "client_first_name", "client_last_name", "client_middle_name", "client_region", "client_district", "client_street", "client_house", "client_apartment"];
  const extraClientVars = (view?.client_variables || []).filter((v: any) => !STRUCTURED.includes(v.key));

  const NAME_RE = /^[A-Za-zʻʼ'`ʻʼЀ-ӿ\- ]{2,}$/;
  function buildClientValues() {
    return {
      ...values,
      client_name: fullName, client_phone: phone,
      client_first_name: ism.trim(), client_last_name: familiya.trim(), client_middle_name: sharif.trim(),
      client_region: addr.region, client_district: addr.district, client_street: addr.street.trim(),
      client_house: addr.house.trim(), client_apartment: addr.apartment.trim(), client_address: fullAddress,
    };
  }
  function validateForm(): string {
    if (!familiya.trim() || !NAME_RE.test(familiya.trim())) return t("client.errLastName");
    if (!ism.trim() || !NAME_RE.test(ism.trim())) return t("client.errFirstName");
    if (!sharif.trim() || !NAME_RE.test(sharif.trim())) return t("client.errMiddleName");
    if (phoneDigits.length !== 9) return t("client.errPhone");
    if (!addr.region) return t("client.errRegion");
    if (!addr.district) return t("client.errDistrict");
    if (!addr.street.trim()) return t("client.errStreet");
    for (const v of extraClientVars) {
      const val = (values[v.key] || "").trim();
      if (!val) return `${STD_FIELD_KEYS[v.key] ? t(STD_FIELD_KEYS[v.key]) : v.label}: ${t("client.errRequired")}`;
      if (v.key === "client_passport" && !/^[A-Za-z]{2}\d{7}$/.test(val.replace(/\s/g, ""))) return t("client.errPassport");
    }
    if (!agree) return t("client.errConsentFirst");
    return "";
  }

  useEffect(() => {
    api(`/sign/${token}`, { auth: false })
      .then((v) => { setView(v); if (["client_signed", "owner_confirmed", "completed"].includes(v.status)) setStep("done"); })
      .catch((e) => setLoadErr(t(e.message)));
  }, [token]);

  const [botUsername, setBotUsername] = useState("");
  useEffect(() => {
    api(`/public/config`, { auth: false }).then((c) => setBotUsername(c.bot_username || "")).catch(() => {});
  }, []);

  async function checkAccess() {
    setErr(""); setBusy(true);
    try {
      const full = await api(`/sign/${token}/access`, { method: "POST", auth: false, body: { code: accessInput } });
      setView(full);
      if (["client_signed", "owner_confirmed", "completed"].includes(full.status)) setStep("done");
    } catch (e: any) { setErr(t(e.message)); } finally { setBusy(false); }
  }

  async function requestOtp() {
    setErr("");
    const v = validateForm();
    if (v) return setErr(v);
    setBusy(true);
    try {
      const r = await api(`/sign/${token}/otp/request`, { method: "POST", auth: false, body: { phone } });
      setMockCode(r.mock_code);
      setStep("otp");
    } catch (e: any) { setErr(t(e.message)); } finally { setBusy(false); }
  }
  async function verifyOtp() {
    setErr(""); setBusy(true);
    try {
      await api(`/sign/${token}/otp/verify`, { method: "POST", auth: false, body: { phone, code } });
      // Render the filled contract so the client sees what they're signing
      try {
        const p = await api(`/sign/${token}/preview`, {
          method: "POST", auth: false,
          body: { client_name: fullName, client_phone: phone, client_values: buildClientValues() },
        });
        setPreviewHtml(p.html || "");
      } catch {}
      setStep("sign");
    } catch (e: any) { setErr(t(e.message)); } finally { setBusy(false); }
  }
  async function submit() {
    setErr("");
    if (view?.client_signature_required && !signature) return setErr(t("client.errSignatureRequired"));
    setBusy(true);
    try {
      await api(`/sign/${token}/submit`, { method: "POST", auth: false, body: { client_name: fullName, client_phone: phone, client_values: buildClientValues(), signature_image: signature || "" } });
      setStep("done");
    } catch (e: any) { setErr(t(e.message)); } finally { setBusy(false); }
  }

  if (loadErr) return <Shell><div className="card text-center"><p className="text-red-600">{loadErr}</p></div></Shell>;
  if (!view) return <Shell><div className="card animate-pulse text-center text-slate-400">{t("client.loading")}</div></Shell>;

  // Access-code gate — the owner shared a code separately
  if (view.needs_code) {
    return (
      <Shell title={view.template_title}>
        <div className="card space-y-4">
          <div className="flex items-center gap-2 text-sm text-slate-600"><IconShield width={18} height={18} className="text-brand" /> {t("client.accessCodePrompt")}</div>
          <input
            className="input text-center text-lg tracking-[0.3em]"
            value={accessInput}
            onChange={(e) => setAccessInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") checkAccess(); }}
            placeholder={t("client.accessCodePlaceholder")}
            autoFocus
          />
          {err && <ErrBox>{err}</ErrBox>}
          <button onClick={checkAccess} disabled={busy} className="btn-primary w-full py-3">{busy ? "..." : t("client.openContract")}</button>
        </div>
      </Shell>
    );
  }

  const activeIdx = STEPS.findIndex((s) => s.key === step);

  return (
    <Shell title={view.template_title} wide={step === "sign"}>
      {step !== "done" && (
        <div className="mb-6 flex items-center gap-2">
          {STEPS.map((s, i) => (
            <div key={s.key} className="flex flex-1 items-center gap-2">
              <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${i < activeIdx ? "bg-emerald-500 text-white" : i === activeIdx ? "bg-brand text-white" : "bg-slate-200 text-slate-400"}`}>
                {i < activeIdx ? "✓" : i + 1}
              </div>
              <span className={`text-xs font-medium ${i <= activeIdx ? "text-brand-900" : "text-slate-400"}`}>{t(s.labelKey)}</span>
              {i < STEPS.length - 1 && <span className={`h-px flex-1 ${i < activeIdx ? "bg-emerald-400" : "bg-slate-200"}`} />}
            </div>
          ))}
        </div>
      )}

      {step === "done" && (
        <div className="card text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600"><IconCheckCircle width={32} height={32} /></span>
          <h2 className="mt-4 text-xl font-bold text-brand-900">{t("client.signatureAccepted")}</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-slate-500">
            {t("client.donePartnerConfirm")}
          </p>
          {botUsername && (
            <a
              href={`https://t.me/${botUsername}`}
              target="_blank"
              rel="noreferrer"
              className="btn-primary mx-auto mt-5 inline-flex"
            >
              {t("client.botCta")}
            </a>
          )}
          {botUsername && <p className="hint mt-2">{t("client.botHint")}</p>}
        </div>
      )}

      {step === "form" && (
        <div className="card space-y-4">
          {/* Name */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div><label className="label">{t("client.lastName")}</label><input className="input" value={familiya} onChange={(e) => setFamiliya(e.target.value)} placeholder={t("client.lastName")} /></div>
            <div><label className="label">{t("client.firstName")}</label><input className="input" value={ism} onChange={(e) => setIsm(e.target.value)} placeholder={t("client.firstName")} /></div>
            <div><label className="label">{t("client.middleName")}</label><input className="input" value={sharif} onChange={(e) => setSharif(e.target.value)} placeholder={t("client.middleName")} /></div>
          </div>

          {/* Phone with +998 prefix */}
          <div>
            <label className="label">{t("client.phone")}</label>
            <div className="flex">
              <span className="flex items-center rounded-l-lg border border-r-0 border-slate-300 bg-slate-50 px-3 text-sm text-slate-500">+998</span>
              <input className="input rounded-l-none" inputMode="numeric" value={phoneDigits} onChange={(e) => setPhoneDigits(e.target.value.replace(/\D/g, "").slice(0, 9))} placeholder="901234567" />
            </div>
          </div>

          {/* Address */}
          <div>
            <p className="kicker mb-2">{t("client.address")}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label">{t("client.region")}</label>
                <select className="input" value={addr.region} onChange={(e) => setAddr({ ...addr, region: e.target.value, district: "" })}>
                  <option value="">{t("client.select")}</option>
                  {UZ_REGIONS.map((r) => <option key={r.region} value={r.region}>{r.region}</option>)}
                </select>
              </div>
              <div>
                <label className="label">{t("client.district")}</label>
                <select className="input" value={addr.district} disabled={!addr.region} onChange={(e) => setAddr({ ...addr, district: e.target.value })}>
                  <option value="">{addr.region ? t("client.select") : t("client.selectRegionFirst")}</option>
                  {districts.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
            </div>
            <div className="mt-3"><label className="label">{t("client.street")}</label><input className="input" value={addr.street} onChange={(e) => setAddr({ ...addr, street: e.target.value })} placeholder={t("client.streetPlaceholder")} /></div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div><label className="label">{t("client.house")}</label><input className="input" value={addr.house} onChange={(e) => setAddr({ ...addr, house: e.target.value })} placeholder={t("client.optional")} /></div>
              <div><label className="label">{t("client.apartment")}</label><input className="input" value={addr.apartment} onChange={(e) => setAddr({ ...addr, apartment: e.target.value })} placeholder={t("client.optional")} /></div>
            </div>
          </div>

          {/* Template-driven extra fields (passport, etc.) */}
          {extraClientVars.map((v: any) => (
            <div key={v.key}>
              <label className="label">{STD_FIELD_KEYS[v.key] ? t(STD_FIELD_KEYS[v.key]) : v.label}</label>
              {v.type === "date" ? (
                <DateInput value={values[v.key] || ""} onChange={(iso) => setValues({ ...values, [v.key]: iso })} />
              ) : (
                <input
                  type={v.type === "number" ? "number" : "text"}
                  className="input"
                  value={values[v.key] || ""}
                  onChange={(e) => setValues({ ...values, [v.key]: e.target.value })}
                  placeholder={v.key === "client_passport" ? "AB1234567" : ""}
                />
              )}
            </div>
          ))}

          <label className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-4 w-4 accent-brand" />
            <span>{t("client.consent")}</span>
          </label>

          {err && <ErrBox>{err}</ErrBox>}
          <button onClick={requestOtp} disabled={busy} className="btn-primary w-full py-3">{busy ? "..." : t("client.continueSms")}</button>
        </div>
      )}

      {step === "otp" && (
        <div className="card space-y-4">
          <div className="flex items-center gap-2 text-sm text-slate-600"><IconShield width={18} height={18} className="text-brand" /> {phone} {t("client.otpPrompt")}</div>
          {mockCode && <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700">{t("client.demoModeCode")} <b>{mockCode}</b> ({t("client.or")} <b>000000</b>)</div>}
          <input className="input text-center text-lg tracking-[0.5em]" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} placeholder="••••••" />
          {err && <ErrBox>{err}</ErrBox>}
          <div className="flex gap-2">
            <button onClick={() => setStep("form")} className="btn-outline">{t("client.back")}</button>
            <button onClick={verifyOtp} disabled={busy} className="btn-primary flex-1">{busy ? "..." : t("client.confirm")}</button>
          </div>
        </div>
      )}

      {step === "sign" && (
        <div className="card space-y-4">
          {previewHtml && (
            <div>
              <DocViewer html={previewHtml} label={t("client.reviewContract")} />
              <p className="hint mt-1">{t("client.reviewHint")}</p>
            </div>
          )}
          <div className="flex items-center gap-2 text-sm font-medium text-slate-700">
            <IconSignature width={18} height={18} className="text-brand" /> {t("client.drawSignature")}
            {!view?.client_signature_required && <span className="text-xs font-normal text-slate-400">({t("client.optional")})</span>}
          </div>
          <SignaturePad onChange={setSignature} />
          {err && <ErrBox>{err}</ErrBox>}
          <div className="flex gap-2">
            <button onClick={() => setStep("otp")} className="btn-outline">{t("client.back")}</button>
            <button onClick={submit} disabled={busy} className="btn-primary flex-1 py-3">{busy ? t("client.sending") : t("client.signAndSend")}</button>
          </div>
        </div>
      )}
    </Shell>
  );
}

function Shell({ title, wide, children }: { title?: string; wide?: boolean; children: React.ReactNode }) {
  const { t } = useI18n();
  const max = wide ? "max-w-3xl" : "max-w-lg";
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className={`mx-auto flex ${max} items-center justify-between px-4 py-3.5`}>
          <Logo />
          <span className="badge bg-brand/10 text-brand"><IconShield width={13} height={13} /> {t("client.secure")}</span>
        </div>
      </header>
      <main className={`mx-auto ${max} px-4 py-8`}>
        {title && (
          <div className="mb-5 flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand"><IconFile width={22} height={22} /></span>
            <div>
              <p className="kicker">{t("client.contractKicker")}</p>
              <h1 className="text-xl font-bold text-brand-900">{title}</h1>
            </div>
          </div>
        )}
        {children}
        <p className="mt-6 text-center text-xs text-slate-400">{t("client.footerProtected")}</p>
      </main>
    </div>
  );
}

function ErrBox({ children }: { children: React.ReactNode }) {
  return <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600">{children}</div>;
}
