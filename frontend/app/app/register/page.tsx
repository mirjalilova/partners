"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import Logo from "@/components/Logo";
import { IconArrowRight, IconCheckCircle, IconScale, IconSignature } from "@/components/icons";
import { api, setAuth } from "@/lib/api";
import { useI18n } from "@/lib/i18n";

export default function OwnerRegister() {
  const { t } = useI18n();
  const router = useRouter();
  const [f, setF] = useState({ business_name: "", full_name: "", email: "", phone: "", password: "" });
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setLoading(true);
    try {
      const res = await api("/auth/register", { method: "POST", auth: false, body: f });
      setAuth(res.access_token, res.role, res.business_id);
      router.push("/app");
    } catch (e: any) {
      setErr(t(e.message));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="flex flex-col justify-center px-6 py-10 sm:px-12 lg:px-20">
        <div className="mx-auto w-full max-w-sm">
          <Link href="/home"><Logo /></Link>
          <h1 className="mt-10 text-2xl font-bold text-brand-900">{t("owner.registerTitle")}</h1>
          <p className="mt-1.5 text-sm text-slate-500">{t("owner.registerSubtitle")}</p>

          <form onSubmit={submit} className="mt-7 space-y-4">
            <div>
              <label className="label">{t("owner.orgPartnerName")}</label>
              <input className="input" value={f.business_name} onChange={(e) => setF({ ...f, business_name: e.target.value })} required />
            </div>
            <div>
              <label className="label">{t("owner.fullName")}</label>
              <input className="input" value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">{t("owner.email")}</label>
                <input className="input" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required />
              </div>
              <div>
                <label className="label">{t("owner.phone")}</label>
                <input className="input" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="+998..." />
              </div>
            </div>
            <div>
              <label className="label">{t("owner.password")}</label>
              <input className="input" type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required />
            </div>
            {err && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600">{err}</div>}
            <button className="btn-primary w-full py-3" disabled={loading}>
              {loading ? t("owner.creating") : <>{t("owner.registerTitle")} <IconArrowRight width={16} height={16} /></>}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-500">
            {t("owner.haveAccount")} <Link href="/app/login" className="font-medium text-brand hover:underline">{t("owner.login")}</Link>
          </p>
        </div>
      </div>

      <div className="relative hidden overflow-hidden bg-brand-900 lg:block">
        <div className="absolute inset-0 bg-gradient-to-br from-brand-800 to-brand-900" />
        <div className="relative flex h-full flex-col justify-center px-16 text-white">
          <IconScale width={40} height={40} className="text-accent" />
          <h2 className="mt-6 text-3xl font-bold leading-snug">{t("owner.marketingHeadline")}</h2>
          <ul className="mt-8 space-y-4 text-slate-200">
            {[
              { Icon: IconSignature, text: t("owner.marketingPoint1") },
              { Icon: IconCheckCircle, text: t("owner.marketingPoint2") },
            ].map((x) => (
              <li key={x.text} className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-accent"><x.Icon width={18} height={18} /></span>
                {x.text}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
