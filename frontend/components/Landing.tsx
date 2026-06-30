"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

import LangSwitcher from "@/components/LangSwitcher";
import Logo from "@/components/Logo";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import {
  IconArrowRight,
  IconBuilding,
  IconCheck,
  IconCheckCircle,
  IconFile,
  IconLink,
  IconQr,
  IconScale,
  IconShield,
  IconSignature,
  IconStamp,
  IconUpload,
} from "@/components/icons";

const FEATURES = [
  { Icon: IconUpload, titleKey: "misc.feature.templates.title", textKey: "misc.feature.templates.text" },
  { Icon: IconSignature, titleKey: "misc.feature.signature.title", textKey: "misc.feature.signature.text" },
  { Icon: IconStamp, titleKey: "misc.feature.dualConfirm.title", textKey: "misc.feature.dualConfirm.text" },
  { Icon: IconShield, titleKey: "misc.feature.legal.title", textKey: "misc.feature.legal.text" },
];

const STEPS = [
  { n: "01", Icon: IconFile, titleKey: "misc.step.template.title", textKey: "misc.step.template.text" },
  { n: "02", Icon: IconLink, titleKey: "misc.step.link.title", textKey: "misc.step.link.text" },
  { n: "03", Icon: IconSignature, titleKey: "misc.step.sign.title", textKey: "misc.step.sign.text" },
  { n: "04", Icon: IconCheckCircle, titleKey: "misc.step.pdf.title", textKey: "misc.step.pdf.text" },
];

function fmtUzs(n: number) {
  return Math.round(n).toLocaleString("ru-RU").replace(/,/g, " ");
}

export default function Landing() {
  const { t, lang } = useI18n();
  const [tiers, setTiers] = useState<any[]>([]);
  useEffect(() => {
    api("/public/tiers", { auth: false }).then(setTiers).catch(() => {});
  }, []);
  const tierName = (tr: any) => (lang === "ru" ? tr.name_ru : lang === "en" ? tr.name_en : tr.name) || tr.name;
  const tierFeatures = (tr: any): string[] => (lang === "ru" ? tr.features_ru : lang === "en" ? tr.features_en : tr.features) || tr.features || [];

  return (
    <div className="min-h-screen bg-white">
      {/* Nav */}
      <header className="sticky top-0 z-30 border-b border-slate-100 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Logo />
          <div className="flex items-center gap-2">
            <a href="#pricing" className="btn-ghost hidden md:inline-flex">{t("landing.navPricing")}</a>
            <LangSwitcher />
            <Link href="/admin/login" className="btn-ghost hidden sm:inline-flex">Admin</Link>
            <Link href="/app/login" className="btn-primary">{t("common.login")} <IconArrowRight width={16} height={16} /></Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-brand-50 via-white to-white" />
        <div className="absolute -right-32 -top-32 -z-10 h-96 w-96 rounded-full bg-accent/10 blur-3xl" />
        <div className="absolute -left-24 top-40 -z-10 h-72 w-72 rounded-full bg-brand/10 blur-3xl" />
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-6 py-16 lg:grid-cols-2 lg:py-24">
          <div>
            <span className="badge mb-5 border border-brand-100 bg-white text-brand shadow-sm">
              <IconScale width={14} height={14} /> {t("landing.badge")}
            </span>
            <h1 className="text-4xl font-extrabold leading-tight text-brand-900 sm:text-5xl">
              {t("landing.heroA")} <span className="text-brand-900 underline decoration-brand-300 decoration-4 underline-offset-4">{t("landing.heroB")}</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-slate-600">{t("landing.heroText")}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/app/login" className="btn-primary px-6 py-3 text-base">
                {t("landing.start")} <IconArrowRight width={18} height={18} />
              </Link>
              <a href="#pricing" className="btn-outline px-6 py-3 text-base">{t("landing.seePricing")}</a>
            </div>
            {/* Trust stats */}
            <div className="mt-10 grid max-w-md grid-cols-3 gap-4">
              {[
                ["landing.statQrV", "landing.statQrL"],
                ["landing.statLangV", "landing.statLangL"],
                ["landing.statEimzoV", "landing.statEimzoL"],
              ].map(([v, l]) => (
                <div key={l}>
                  <div className="text-2xl font-extrabold text-brand-900">{t(v)}</div>
                  <div className="text-xs text-slate-500">{t(l)}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Mockup — a verified contract card */}
          <div className="relative mx-auto w-full max-w-md">
            <div className="absolute -inset-4 -z-10 rounded-[2rem] bg-gradient-to-tr from-brand/10 to-accent/10 blur-2xl" />
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
              <div className="flex items-center gap-3 bg-emerald-50 px-5 py-4">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-500 text-white"><IconCheckCircle width={26} height={26} /></span>
                <div>
                  <p className="text-sm font-bold text-emerald-800">{t("landing.mockTitle")}</p>
                  <p className="text-xs text-emerald-600">{t("landing.mockSub")}</p>
                </div>
              </div>
              <div className="divide-y divide-slate-100 px-5">
                <MockRow icon={<IconBuilding width={16} height={16} />} label={t("client.company")} value="Partners" />
                <MockRow icon={<IconQr width={16} height={16} />} label="Contract ID" value={<span className="font-mono">ZM-2406-2-5</span>} />
                <MockRow icon={<IconShield width={16} height={16} />} label={t("client.statusLabel")} value={<span className="badge bg-emerald-50 text-emerald-700">ACTIVE</span>} />
                <MockRow icon={<IconSignature width={16} height={16} />} label={t("client.clientSignature")} value={t("client.present")} />
              </div>
              <div className="flex items-center gap-3 border-t border-slate-100 px-5 py-4">
                <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-brand text-white"><IconQr width={26} height={26} /></span>
                <p className="text-xs leading-relaxed text-slate-500">{t("landing.mockNote")}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-6xl px-6 py-16">
        <div className="mx-auto mb-10 max-w-2xl text-center">
          <p className="kicker">{t("landing.featuresKicker")}</p>
          <h2 className="mt-2 text-3xl font-bold text-brand-900">{t("landing.featuresTitle")}</h2>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <div key={f.titleKey} className="card transition hover:shadow-lift">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand/10 text-brand">
                <f.Icon width={22} height={22} />
              </span>
              <h3 className="mt-4 font-semibold text-brand-900">{t(f.titleKey)}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{t(f.textKey)}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="bg-brand-900 py-16 text-white">
        <div className="mx-auto max-w-6xl px-6">
          <p className="kicker text-accent">{t("misc.how.kicker")}</p>
          <h2 className="mt-2 text-3xl font-bold">{t("misc.how.title")}</h2>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s) => (
              <div key={s.n} className="relative rounded-2xl border border-white/10 bg-white/5 p-6">
                <span className="text-sm font-bold text-accent">{s.n}</span>
                <span className="mt-3 flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 text-white">
                  <s.Icon width={20} height={20} />
                </span>
                <h3 className="mt-4 font-semibold">{t(s.titleKey)}</h3>
                <p className="mt-1 text-sm text-slate-300">{t(s.textKey)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      {tiers.length > 0 && (
        <section id="pricing" className="mx-auto max-w-6xl scroll-mt-20 px-6 py-16">
          <div className="mx-auto mb-10 max-w-2xl text-center">
            <p className="kicker">{t("landing.pricingKicker")}</p>
            <h2 className="mt-2 text-3xl font-bold text-brand-900">{t("landing.pricingTitle")}</h2>
            <p className="mt-2 text-slate-500">{t("landing.pricingText")}</p>
          </div>
          <div className="grid gap-5 lg:grid-cols-3">
            {tiers.map((tr) => (
              <div key={tr.id} className={`relative flex flex-col rounded-2xl border bg-white p-6 shadow-card transition ${tr.is_popular ? "border-brand ring-2 ring-brand/20 lg:-translate-y-1" : "border-slate-200 hover:shadow-lift"}`}>
                {tr.is_popular && <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-brand px-3 py-1 text-xs font-bold text-white shadow-sm">{t("owner.subPopular")}</span>}
                <h3 className="text-lg font-bold text-brand-900">{tierName(tr)}</h3>
                <div className="mt-3">
                  <span className="text-xs text-slate-400">{t("landing.from")} </span>
                  <span className="text-3xl font-extrabold text-brand-900">{fmtUzs(tr.price_1mo)}</span>
                  <span className="ml-1 text-sm text-slate-500">{t("owner.subSum")} / {t("owner.subPerMonth")}</span>
                </div>
                <ul className="mt-5 flex-1 space-y-2.5">
                  {tierFeatures(tr).slice(0, 6).map((f: string, i: number) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-slate-600">
                      <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-600"><IconCheck width={11} height={11} /></span>
                      {f}
                    </li>
                  ))}
                </ul>
                <Link href="/app/login" className={`mt-6 w-full py-3 text-center ${tr.is_popular ? "btn-primary" : "btn-outline"}`}>{t("landing.start")}</Link>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Roles */}
      <section className="mx-auto max-w-6xl px-6 pb-4">
        <div className="grid gap-5 md:grid-cols-3">
          <RoleCard Icon={IconScale} title={t("misc.role.admin.title")} text={t("misc.role.admin.text")} href="/admin/login" cta={t("misc.role.admin.cta")} />
          <RoleCard Icon={IconBuilding} title={t("misc.role.owner.title")} text={t("misc.role.owner.text")} href="/app/login" cta={t("misc.role.owner.cta")} featured />
          <RoleCard Icon={IconSignature} title={t("misc.role.client.title")} text={t("misc.role.client.text")} cta={t("misc.role.client.cta")} />
        </div>
      </section>

      {/* CTA banner */}
      <section className="mx-auto max-w-6xl px-6 py-16">
        <div className="relative overflow-hidden rounded-3xl bg-brand-900 px-8 py-14 text-center text-white shadow-card">
          <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-accent/20 blur-3xl" />
          <div className="absolute -bottom-24 -left-10 h-64 w-64 rounded-full bg-brand/30 blur-3xl" />
          <h2 className="relative text-3xl font-bold sm:text-4xl">{t("landing.ctaTitle")}</h2>
          <p className="relative mx-auto mt-3 max-w-xl text-slate-300">{t("landing.ctaText")}</p>
          <div className="relative mt-7 flex flex-wrap justify-center gap-3">
            <Link href="/app/login" className="btn-accent px-7 py-3 text-base">{t("landing.start")} <IconArrowRight width={18} height={18} /></Link>
            <a href="#pricing" className="btn px-7 py-3 text-base text-white ring-1 ring-white/30 hover:bg-white/10">{t("landing.seePricing")}</a>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-6 text-sm text-slate-400 sm:flex-row">
          <Logo />
          <p>{t("misc.footer.copyright")}</p>
        </div>
      </footer>
    </div>
  );
}

function MockRow({ icon, label, value }: any) {
  return (
    <div className="flex items-center gap-3 py-3">
      <span className="text-slate-400">{icon}</span>
      <span className="flex-1 text-sm text-slate-500">{label}</span>
      <span className="text-right text-sm font-medium text-brand-900">{value}</span>
    </div>
  );
}

function RoleCard({ Icon, title, text, href, cta, featured }: any) {
  const inner = (
    <div className={`card h-full transition ${featured ? "ring-2 ring-brand" : "hover:shadow-lift"}`}>
      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand/10 text-brand">
        <Icon width={22} height={22} />
      </span>
      <h3 className="mt-4 text-lg font-semibold text-brand-900">{title}</h3>
      <p className="mt-1.5 text-sm text-slate-500">{text}</p>
      <span className={`mt-4 inline-flex items-center gap-1.5 text-sm font-semibold ${href ? "text-brand" : "text-slate-400"}`}>
        {cta} {href && <IconArrowRight width={15} height={15} />}
      </span>
    </div>
  );
  return href ? <Link href={href}>{inner}</Link> : <div>{inner}</div>;
}
