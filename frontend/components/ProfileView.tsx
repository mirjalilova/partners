"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import DashboardShell, { PageHeader } from "@/components/DashboardShell";
import { IconCheckCircle, IconShield } from "@/components/icons";
import { ADMIN_NAV, OWNER_NAV } from "@/components/navConfig";
import { api, logout } from "@/lib/api";
import { useI18n } from "@/lib/i18n";

export default function ProfileView({ role }: { role: "admin" | "owner" }) {
  const { t } = useI18n();
  const router = useRouter();
  const base = role === "admin" ? "/admin" : "/app";
  const nav = role === "admin" ? ADMIN_NAV : OWNER_NAV;
  const roleLabel = t(role === "admin" ? "role.admin" : "role.owner");

  const [me, setMe] = useState<any>(null);
  const [form, setForm] = useState({ full_name: "", phone: "", position: "", email: "" });
  const [pw, setPw] = useState({ current_password: "", new_password: "" });
  const [toast, setToast] = useState("");
  const [err, setErr] = useState("");

  async function load() {
    try {
      const m = await api("/auth/me");
      setMe(m);
      setForm({ full_name: m.full_name || "", phone: m.phone || "", position: m.position || "", email: m.email || "" });
    } catch {
      router.push(`${base}/login`);
    }
  }
  useEffect(() => { load(); }, []);

  function flash(m: string) { setToast(m); setTimeout(() => setToast(""), 4000); }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api("/auth/me", { method: "PATCH", body: form });
      load();
      flash(t("misc.profile.savedToast"));
    } catch (e: any) { flash(t(e.message)); }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    try {
      await api("/auth/change-password", { method: "POST", body: pw });
      setPw({ current_password: "", new_password: "" });
      flash(t("misc.profile.passwordChangedToast"));
    } catch (e: any) { setErr(t(e.message)); }
  }

  const initials = (me?.full_name || "?").split(" ").map((s: string) => s[0]).slice(0, 2).join("").toUpperCase();

  return (
    <DashboardShell
      role={role}
      userLabel={me?.email || me?.full_name || "..."}
      nav={nav}
      active="profile"
      onNav={(k) => router.push(`${base}?tab=${k}`)}
      onLogout={logout}
    >
      {toast && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700">
          <IconCheckCircle width={16} height={16} /> {toast}
        </div>
      )}

      <PageHeader title={t("misc.profile.title")} subtitle={t("misc.profile.subtitle")} />

      <div className="card mb-6 flex items-center gap-4">
        <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand text-xl font-bold text-white">{initials}</span>
        <div>
          <h1 className="text-xl font-bold text-brand-900">{me?.full_name || "..."}</h1>
          <p className="text-sm text-slate-500">{me?.email}</p>
          <span className="badge mt-1 bg-brand/10 text-brand">{roleLabel}</span>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <form onSubmit={saveProfile} className="card space-y-3">
          <h2 className="font-semibold text-brand-900">{t("misc.profile.infoHeading")}</h2>
          <div><label className="label">{t("misc.profile.fullName")}</label><input className="input" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></div>
          <div><label className="label">{t("misc.profile.phone")}</label><input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+998..." /></div>
          <div><label className="label">{t("misc.profile.position")}</label><input className="input" value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} placeholder={t("misc.profile.positionPlaceholder")} /></div>
          <div><label className="label">{t("misc.profile.email")}</label><input type="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /><p className="hint">{t("misc.profile.emailHint")}</p></div>
          <button className="btn-primary w-full">{t("misc.profile.save")}</button>
        </form>

        <form onSubmit={changePassword} className="card space-y-3">
          <h2 className="flex items-center gap-2 font-semibold text-brand-900"><IconShield width={18} height={18} className="text-brand" /> {t("misc.profile.changePassword")}</h2>
          <div><label className="label">{t("misc.profile.currentPassword")}</label><input type="password" className="input" value={pw.current_password} onChange={(e) => setPw({ ...pw, current_password: e.target.value })} required /></div>
          <div><label className="label">{t("misc.profile.newPassword")}</label><input type="password" className="input" value={pw.new_password} onChange={(e) => setPw({ ...pw, new_password: e.target.value })} required /></div>
          {err && <p className="text-sm text-red-600">{err}</p>}
          <button className="btn-outline w-full">{t("misc.profile.changeBtn")}</button>
        </form>
      </div>
    </DashboardShell>
  );
}
