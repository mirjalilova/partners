"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

import LangSwitcher from "@/components/LangSwitcher";
import { useI18n } from "@/lib/i18n";

import Logo from "./Logo";
import { IconLogout } from "./icons";

export type NavItem = { key: string; label: string; tkey?: string; Icon: any };

export default function DashboardShell({
  role,
  userLabel,
  nav,
  active,
  onNav,
  onLogout,
  children,
}: {
  role: string;
  userLabel: string;
  nav: NavItem[];
  active: string;
  onNav: (key: string) => void;
  onLogout: () => void;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { t } = useI18n();
  const [confirmOut, setConfirmOut] = useState(false);
  function logout() {
    onLogout();
    router.push(role === "admin" ? "/admin/login" : "/app/login");
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      {confirmOut && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand-900/40 p-4 backdrop-blur-sm" onClick={() => setConfirmOut(false)}>
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-lift" onClick={(e) => e.stopPropagation()}>
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-500"><IconLogout width={24} height={24} /></span>
            <h2 className="mt-4 text-lg font-bold text-brand-900">{t("shell.logoutConfirm")}</h2>
            <p className="mt-1 text-sm text-slate-500">{t("shell.logoutQ")}</p>
            <div className="mt-5 flex gap-2">
              <button onClick={() => setConfirmOut(false)} className="btn-outline flex-1">{t("common.cancel")}</button>
              <button onClick={logout} className="btn-primary flex-1 bg-red-600 hover:bg-red-700">{t("shell.yesLogout")}</button>
            </div>
          </div>
        </div>
      )}
      {/* Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-brand-800 bg-brand-900 px-4 py-5 text-slate-300 md:flex">
        <div className="flex items-center justify-between px-2">
          <Logo light />
          <LangSwitcher light />
        </div>
        <nav className="mt-8 space-y-1">
          {nav.map((n) => {
            const on = n.key === active;
            return (
              <button
                key={n.key}
                onClick={() => onNav(n.key)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  on ? "bg-white/10 text-white" : "text-slate-300 hover:bg-white/5 hover:text-white"
                }`}
              >
                <n.Icon width={18} height={18} />
                {n.tkey ? t(n.tkey) : n.label}
              </button>
            );
          })}
        </nav>
        <div className="mt-auto rounded-xl bg-white/5 p-3">
          <button onClick={() => router.push(role === "admin" ? "/admin/profile" : "/app/profile")} className="block w-full text-left transition hover:opacity-80">
            <p className="text-xs text-slate-400">{t(role === "admin" ? "role.admin" : "role.owner")}</p>
            <p className="truncate text-sm font-medium text-white">{userLabel}</p>
            <span className="mt-1 inline-block text-[11px] text-slate-400">{t("shell.viewProfile")}</span>
          </button>
          <button onClick={() => setConfirmOut(true)} className="mt-2 flex items-center gap-2 text-xs text-slate-300 hover:text-white">
            <IconLogout width={14} height={14} /> {t("shell.logout")}
          </button>
        </div>
      </aside>

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile topbar */}
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 md:hidden">
          <Logo />
          <div className="flex items-center gap-2">
            <LangSwitcher />
            <button onClick={() => setConfirmOut(true)} className="btn-ghost px-2 py-1">
              <IconLogout width={18} height={18} />
            </button>
          </div>
        </header>
        {/* Mobile nav */}
        <div className="flex gap-1 overflow-x-auto border-b border-slate-200 bg-white px-2 py-2 md:hidden">
          {nav.map((n) => (
            <button
              key={n.key}
              onClick={() => onNav(n.key)}
              className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-1.5 text-sm ${
                n.key === active ? "bg-brand text-white" : "text-slate-600"
              }`}
            >
              <n.Icon width={16} height={16} /> {n.tkey ? t(n.tkey) : n.label}
            </button>
          ))}
        </div>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
    </div>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold text-brand-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function StatCard({ label, value, Icon, tone = "brand", onClick }: { label: string; value: React.ReactNode; Icon: any; tone?: string; onClick?: () => void }) {
  const tones: Record<string, string> = {
    brand: "bg-brand/10 text-brand",
    emerald: "bg-emerald-50 text-emerald-600",
    amber: "bg-amber-50 text-amber-600",
    violet: "bg-violet-50 text-violet-600",
  };
  const inner = (
    <>
      <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${tones[tone]}`}>
        <Icon width={22} height={22} />
      </span>
      <div>
        <div className="text-2xl font-bold text-brand-900">{value}</div>
        <div className="text-xs font-medium text-slate-500">{label}</div>
      </div>
    </>
  );
  if (onClick) {
    return (
      <button onClick={onClick} className="card flex w-full items-center gap-4 p-5 text-left transition hover:shadow-lift hover:ring-1 hover:ring-brand/20">
        {inner}
      </button>
    );
  }
  return <div className="card flex items-center gap-4 p-5">{inner}</div>;
}

export function EmptyState({ Icon, title, subtitle }: { Icon: any; title: string; subtitle?: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/50 px-6 py-12 text-center">
      <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
        <Icon width={24} height={24} />
      </span>
      <p className="font-medium text-slate-700">{title}</p>
      {subtitle && <p className="mt-1 max-w-xs text-sm text-slate-400">{subtitle}</p>}
    </div>
  );
}
