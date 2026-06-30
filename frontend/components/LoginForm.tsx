"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import LangSwitcher from "@/components/LangSwitcher";
import Logo from "@/components/Logo";
import { api, setAuth } from "@/lib/api";
import { useI18n } from "@/lib/i18n";

import { IconArrowRight, IconCheckCircle, IconShield, IconSignature } from "./icons";

export default function LoginForm({
  titleKey,
  subtitleKey,
  expectedRole,
  redirectTo,
  hint,
  registerHref,
}: {
  titleKey: string;
  subtitleKey: string;
  expectedRole: "admin" | "owner";
  redirectTo: string;
  hint?: string;
  registerHref?: string;
}) {
  const router = useRouter();
  const { t } = useI18n();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setLoading(true);
    try {
      const res = await api("/auth/login", { method: "POST", auth: false, body: { email, password } });
      if (res.role !== expectedRole) throw new Error("Bu sahifa boshqa rol uchun mo'ljallangan");
      setAuth(res.access_token, res.role, res.business_id);
      router.push(redirectTo);
    } catch (e: any) {
      setErr(t(e.message));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Left — form */}
      <div className="flex flex-col justify-center px-6 py-10 sm:px-12 lg:px-20">
        <div className="mx-auto w-full max-w-sm">
          <div className="flex items-center justify-between">
            <Link href="/home"><Logo imgClassName="h-7" /></Link>
            <LangSwitcher />
          </div>
          <h1 className="mt-10 text-2xl font-bold text-brand-900">{t(titleKey)}</h1>
          <p className="mt-1.5 text-sm text-slate-500">{t(subtitleKey)}</p>

          <form onSubmit={submit} className="mt-7 space-y-4">
            <div>
              <label className="label">{t("common.email")}</label>
              <input className="input" type="email" placeholder="email@misol.uz" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div>
              <label className="label">{t("common.password")}</label>
              <input className="input" type="password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
            {err && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600">{err}</div>
            )}
            <button className="btn-primary w-full py-3" disabled={loading}>
              {loading ? "..." : <>{t("common.login")} <IconArrowRight width={16} height={16} /></>}
            </button>
          </form>

          {hint && (
            <div className="mt-5 rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-500">{hint}</div>
          )}
          {registerHref && (
            <p className="mt-6 text-center text-sm text-slate-500">
              {t("auth.noAccount")} <Link href={registerHref} className="font-medium text-brand hover:underline">{t("auth.register")}</Link>
            </p>
          )}
          <p className="mt-3 text-center text-sm text-slate-400">
            <Link href="/home" className="hover:text-brand">{t("common.toHome")}</Link>
          </p>
        </div>
      </div>

      {/* Right — brand panel */}
      <div className="relative hidden overflow-hidden bg-brand-900 lg:block">
        <div className="absolute inset-0 bg-gradient-to-br from-brand-800 to-brand-900" />
        {/* faded emblem watermark */}
        <img src="/partners-mark.png" alt="" aria-hidden className="pointer-events-none absolute -bottom-16 -right-16 w-96 opacity-[0.06]" />
        <div className="relative flex h-full flex-col justify-center px-16 text-white">
          <Logo light imgClassName="h-16 self-start" />
          <h2 className="mt-9 text-3xl font-bold leading-snug">
            Ishonchli, qonuniy va<br />tezkor shartnomalar
          </h2>
          <ul className="mt-8 space-y-4 text-slate-200">
            {[
              { Icon: IconSignature, t: "Elektron imzo va muhr" },
              { Icon: IconShield, t: "Audit log va ma'lumotlar shifrlash" },
              { Icon: IconCheckCircle, t: "3 daqiqada tayyor PDF shartnoma" },
            ].map((x) => (
              <li key={x.t} className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-accent">
                  <x.Icon width={18} height={18} />
                </span>
                {x.t}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
