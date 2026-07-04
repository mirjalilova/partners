"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import DashboardShell, { EmptyState, PageHeader, StatCard } from "@/components/DashboardShell";
import DateInput from "@/components/DateInput";
import DocViewer from "@/components/DocViewer";
import SignaturePad from "@/components/SignaturePad";
import StatusBadge from "@/components/StatusBadge";
import {
  IconCheck,
  IconCheckCircle,
  IconClock,
  IconCopy,
  IconDownload,
  IconFile,
  IconLink,
  IconPlus,
  IconQr,
  IconSignature,
  IconStamp,
  IconTag,
  IconUsers,
  IconXCircle,
} from "@/components/icons";
import { OWNER_NAV } from "@/components/navConfig";
import { API_URL, api, logout } from "@/lib/api";
import { copyText } from "@/lib/clipboard";
import { STD_FIELD_KEYS } from "@/lib/fieldLabels";
import { useI18n } from "@/lib/i18n";

const NAV = OWNER_NAV;

export default function OwnerDashboard() {
  const { t } = useI18n();
  const router = useRouter();
  const [active, setActive] = useState(() =>
    typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("tab") || "contracts" : "contracts"
  );
  const [me, setMe] = useState<any>(null);
  const [templates, setTemplates] = useState<any[]>([]);
  const [contracts, setContracts] = useState<any[]>([]);
  const [toast, setToast] = useState<{ msg: string; kind: "success" | "error" } | null>(null);

  async function load() {
    try {
      setMe(await api("/auth/me"));
      setTemplates(await api("/templates"));
      setContracts(await api("/contracts"));
    } catch (e: any) {
      const m = String(e.message);
      if (m.includes("401") || m.includes("Avtorizatsiya") || m.includes("faol emas")) router.push("/app/login");
    }
  }
  useEffect(() => {
    load();
  }, []);

  function flash(m: string, kind: "success" | "error" = "success") {
    setToast({ msg: m, kind });
    setTimeout(() => setToast(null), 5000);
  }

  const pending = contracts.filter((c) => c.status === "client_signed").length;
  const done = contracts.filter((c) => c.status === "completed").length;

  return (
    <DashboardShell role="owner" userLabel={me?.full_name || me?.email || "Owner"} nav={NAV} active={active} onNav={setActive} onLogout={logout}>
      {toast && (
        <div className={`mb-4 flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm ${toast.kind === "error" ? "border-red-200 bg-red-50 text-red-700" : "border-emerald-200 bg-emerald-50 text-emerald-700"}`}>
          {toast.kind === "error" ? <IconXCircle width={16} height={16} /> : <IconCheckCircle width={16} height={16} />} {toast.msg}
        </div>
      )}

      {active === "contracts" && (
        <>
          <PageHeader
            title={t("owner.contractsTitle")}
            subtitle={t("owner.contractsSubtitle")}
            action={<button onClick={() => setActive("create")} className="btn-primary"><IconPlus width={16} height={16} /> {t("owner.new")}</button>}
          />
          <div className="mb-6 grid gap-4 sm:grid-cols-3">
            <StatCard label={t("owner.statTotal")} value={contracts.length} Icon={IconUsers} tone="brand" />
            <StatCard label={t("owner.statPending")} value={pending} Icon={IconClock} tone="amber" />
            <StatCard label={t("owner.statDone")} value={done} Icon={IconCheckCircle} tone="emerald" />
          </div>
          <ContractsList contracts={contracts} onChange={load} flash={flash} />
        </>
      )}

      {active === "create" && (
        <CreateSection templates={templates} onCreated={load} flash={flash} goList={() => setActive("contracts")} />
      )}

      {active === "signature" && <SignatureSection flash={flash} />}

      {active === "subscription" && <SubscriptionSection flash={flash} />}
    </DashboardShell>
  );
}

// Pricing / subscription page — tiers (Basic/Pro/Max) are admin-managed; price depends on duration
function fmtUzs(n: number) {
  return Math.round(n).toLocaleString("ru-RU").replace(/,/g, " ");
}
const DURATIONS = [
  { key: "1mo", months: 1, field: "price_1mo", labelKey: "owner.plan1mo" },
  { key: "3mo", months: 3, field: "price_3mo", labelKey: "owner.plan3mo" },
  { key: "1yr", months: 12, field: "price_1yr", labelKey: "owner.plan1yr" },
] as const;

function SubscriptionSection({ flash }: any) {
  const { t, lang } = useI18n();
  const [tiers, setTiers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dur, setDur] = useState<"1mo" | "3mo" | "1yr">("1mo");
  useEffect(() => {
    api("/public/tiers", { auth: false }).then(setTiers).catch(() => {}).finally(() => setLoading(false));
  }, []);
  const cur = DURATIONS.find((d) => d.key === dur)!;
  const tierName = (tr: any) => (lang === "ru" ? tr.name_ru : lang === "en" ? tr.name_en : tr.name) || tr.name;
  const tierFeatures = (tr: any): string[] => (lang === "ru" ? tr.features_ru : lang === "en" ? tr.features_en : tr.features) || tr.features || [];
  const savings = (tr: any) => {
    const monthly = tr.price_1mo * cur.months;
    const price = tr[cur.field];
    if (cur.months === 1 || !monthly || price >= monthly) return 0;
    return Math.round((1 - price / monthly) * 100);
  };
  return (
    <>
      <PageHeader title={t("owner.subTitle")} subtitle={t("owner.subSubtitle")} />

      <div className="mb-6 flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-500"><IconTag width={20} height={20} /></span>
        <div className="flex-1">
          <p className="text-sm font-semibold text-brand-900">{t("owner.subCurrentNone")}</p>
          <p className="text-xs text-slate-400">{t("owner.subCurrentHint")}</p>
        </div>
      </div>

      {/* Duration toggle */}
      <div className="mb-6 flex justify-center">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          {DURATIONS.map((d) => (
            <button key={d.key} onClick={() => setDur(d.key)} className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${dur === d.key ? "bg-brand text-white shadow-sm" : "text-slate-500 hover:text-brand"}`}>
              {t(d.labelKey)}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="card text-center text-slate-400">…</div>
      ) : tiers.length === 0 ? (
        <div className="card text-center text-sm text-slate-400">{t("owner.subNone")}</div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-3">
          {tiers.map((tr) => {
            const price = tr[cur.field];
            const sv = savings(tr);
            return (
              <div
                key={tr.id}
                className={`relative flex flex-col rounded-2xl border bg-white p-6 shadow-card transition ${tr.is_popular ? "border-brand ring-2 ring-brand/20 lg:-translate-y-1" : "border-slate-200 hover:shadow-lift"}`}
              >
                {tr.is_popular && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-brand px-3 py-1 text-xs font-bold text-white shadow-sm">
                    {t("owner.subPopular")}
                  </span>
                )}
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-brand-900">{tierName(tr)}</h3>
                  {sv > 0 && <span className="badge bg-emerald-50 text-emerald-700">−{sv}%</span>}
                </div>
                <div className="mt-4">
                  <span className="text-3xl font-extrabold text-brand-900">{fmtUzs(price)}</span>
                  <span className="ml-1 text-sm text-slate-500">{t("owner.subSum")}</span>
                </div>
                {cur.months > 1 && (
                  <p className="mt-1 text-xs text-slate-400">≈ {fmtUzs(price / cur.months)} {t("owner.subSum")} / {t("owner.subPerMonth")}</p>
                )}

                <ul className="mt-5 flex-1 space-y-2.5">
                  {tierFeatures(tr).map((f: string, i: number) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-slate-600">
                      <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-600"><IconCheck width={11} height={11} /></span>
                      {f}
                    </li>
                  ))}
                </ul>

                <button
                  onClick={() => flash(t("owner.subComingSoon"))}
                  className={`mt-6 w-full py-3 ${tr.is_popular ? "btn-primary" : "btn-outline"}`}
                >
                  {t("owner.subChoose")}
                </button>
              </div>
            );
          })}
        </div>
      )}

      <p className="mt-5 text-center text-xs text-slate-400">{t("owner.subFooter")}</p>
    </>
  );
}

function ContractsList({ contracts, onChange, flash }: any) {
  const { t } = useI18n();
  // The contract currently open in the review modal (must be read before confirming)
  const [reviewId, setReviewId] = useState<number | null>(null);
  const [reviewHtml, setReviewHtml] = useState("");
  const [reviewLoading, setReviewLoading] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [pwd, setPwd] = useState("");
  const [busy, setBusy] = useState(false);

  async function openReview(id: number) {
    setReviewId(id);
    setReviewHtml("");
    setAgreed(false);
    setPwd("");
    setReviewLoading(true);
    try {
      const res = await api(`/contracts/${id}/preview`);
      setReviewHtml(res.html || "");
    } catch (e: any) {
      flash(t(e.message), "error");
    } finally {
      setReviewLoading(false);
    }
  }

  function closeReview() {
    setReviewId(null);
    setReviewHtml("");
    setAgreed(false);
    setPwd("");
  }

  async function confirm(id: number) {
    if (!agreed) return flash(t("owner.mustAcknowledge"), "error");
    if (!pwd) return flash(t("owner.enterPassword"), "error");
    setBusy(true);
    try {
      await api(`/contracts/${id}/confirm`, { method: "POST", body: { password: pwd, acknowledged: true } });
      closeReview();
      onChange();
      flash(t("owner.contractConfirmed"));
    } catch (e: any) {
      flash(t(e.message), "error");
    } finally {
      setBusy(false);
    }
  }

  function copyLink(token: string) {
    const url = `${window.location.origin}/sign/${token}`;
    copyText(url).then((ok) => flash(ok ? t("owner.linkCopied") : t("owner.copyFailed")));
  }

  async function revoke(id: number) {
    if (!window.confirm(t("owner.revokeConfirm"))) return;
    try {
      await api(`/contracts/${id}/revoke`, { method: "POST" });
      onChange();
      flash(t("owner.contractRevoked"));
    } catch (e: any) {
      flash(t(e.message), "error");
    }
  }

  if (contracts.length === 0)
    return <EmptyState Icon={IconUsers} title={t("owner.emptyTitle")} subtitle={t("owner.emptySubtitle")} />;

  return (
    <div className="space-y-3">
      {contracts.map((c: any) => (
        <div key={c.id} className="panel p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-500"><IconFile width={20} height={20} /></span>
              <div>
                <div className="font-semibold text-brand-900">#{c.id} · {c.client_name || t("owner.client")}</div>
                <div className="text-xs text-slate-400">{c.client_phone || t("owner.noPhone")}</div>
              </div>
            </div>
            <StatusBadge status={c.status} />
          </div>

          {(c.status === "sent" || c.status === "viewed") && (
            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <p className="mb-2 text-xs text-slate-500">{t("owner.clientLinkHint")}</p>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => copyLink(c.link_token)} className="btn-outline px-3 py-1.5 text-xs">
                  <IconCopy width={14} height={14} /> {t("owner.copyLink")}
                </button>
                <a href={`/sign/${c.link_token}`} target="_blank" className="btn-outline px-3 py-1.5 text-xs">
                  <IconLink width={14} height={14} /> {t("owner.open")}
                </a>
              </div>
            </div>
          )}

          {c.status === "client_signed" && (
            <div className="mt-4 rounded-xl bg-slate-50/60 p-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-slate-700">{t("owner.clientSignedReview")}</p>
                <button onClick={() => openReview(c.id)} className="btn-accent"><IconFile width={16} height={16} /> {t("owner.openAndReview")}</button>
              </div>
            </div>
          )}

          {c.status === "completed" && (
            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-slate-500">
                  <span className="font-mono font-semibold text-brand-900">{c.public_id}</span>
                  {c.verification_code && <> · {t("owner.code")}: <b>{c.verification_code}</b></>}
                </div>
                <span className="badge bg-emerald-50 text-emerald-700"><IconQr width={12} height={12} /> {t("owner.qrReady")}</span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <a href={`${API_URL}/verify/${c.public_id}/pdf?code=${c.verification_code || ""}`} target="_blank" className="btn-outline px-3 py-1.5 text-xs">
                  <IconDownload width={14} height={14} /> PDF
                </a>
                <a href={`/verify/${c.public_id}`} target="_blank" className="btn-outline px-3 py-1.5 text-xs">
                  <IconQr width={14} height={14} /> {t("owner.verification")}
                </a>
                <button onClick={() => revoke(c.id)} className="btn-ghost px-3 py-1.5 text-xs text-red-500 hover:bg-red-50">
                  <IconXCircle width={14} height={14} /> {t("owner.revoke")}
                </button>
              </div>
            </div>
          )}

          {c.status === "revoked" && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-600">
              {t("owner.revokedNotice")}
            </div>
          )}
        </div>
      ))}

      {/* Review modal — the owner must open, read, then tick the box before confirming */}
      {reviewId !== null && (
        <div className="fixed inset-0 z-[70] flex flex-col bg-slate-900/70 backdrop-blur-sm">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3 text-white">
            <span className="truncate text-sm font-medium">{t("owner.reviewTitle")}</span>
            <button type="button" onClick={closeReview} className="ml-3 shrink-0 rounded-md px-3 py-1 text-sm hover:bg-white/10">✕ {t("owner.cancel")}</button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 sm:p-6">
            <div className="mx-auto max-w-3xl">
              {reviewLoading ? (
                <p className="py-10 text-center text-sm text-white/80">…</p>
              ) : (
                <DocViewer html={reviewHtml} label={t("owner.reviewTitle")} />
              )}
            </div>
          </div>

          <div className="border-t border-white/10 bg-white p-4">
            <div className="mx-auto max-w-3xl">
              <label className="flex cursor-pointer items-start gap-2.5 text-sm text-slate-700">
                <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-emerald-600" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
                <span>{t("owner.ackCheckbox")}</span>
              </label>
              <form onSubmit={(e) => { e.preventDefault(); confirm(reviewId); }} className="mt-3 flex flex-wrap items-center gap-2">
                <input type="password" className="input max-w-[220px]" placeholder={t("owner.passwordPlaceholder")} value={pwd} onChange={(e) => setPwd(e.target.value)} disabled={!agreed} />
                <button className="btn-accent" disabled={!agreed || busy}><IconCheckCircle width={16} height={16} /> {busy ? "..." : t("owner.confirm")}</button>
                <button type="button" onClick={closeReview} className="btn-ghost">{t("owner.cancel")}</button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function CreateSection({ templates, onCreated, flash, goList }: any) {
  const { t } = useI18n();
  const [selected, setSelected] = useState<any | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [client, setClient] = useState({ client_name: "", client_phone: "" });
  const [accessCode, setAccessCode] = useState("");
  const [signatureRequired, setSignatureRequired] = useState(true);
  const [excluded, setExcluded] = useState<string[]>([]);
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const ownerVars = selected ? selected.variables.filter((v: any) => v.filled_by === "owner") : [];
  // Optional sections the admin marked in this template (owner toggles them on/off)
  const optSections = selected
    ? [...String(selected.content || "").matchAll(/<!--CFOPT:([A-Za-z0-9_]+):([^>]*?)-->/g)].map((m: any) => ({ key: m[1], label: (m[2] || "").trim() }))
    : [];

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!accessCode.trim()) return flash(t("owner.codeRequired"), "error");
    setBusy(true);
    try {
      const res = await api("/contracts", { method: "POST", body: { template_id: selected.id, variable_values: values, ...client, access_code: accessCode.trim(), client_signature_required: signatureRequired, excluded_sections: excluded } });
      setLink(res.client_url);
      onCreated();
    } catch (e: any) {
      flash(t(e.message), "error");
    } finally {
      setBusy(false);
    }
  }

  if (link) {
    return (
      <>
        <PageHeader title={t("owner.linkReadyTitle")} subtitle={t("owner.linkReadySubtitle")} />
        <div className="card max-w-xl">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600"><IconLink width={22} height={22} /></span>
          <p className="mt-4 text-sm text-slate-500">{t("owner.clientLinkLabel")}</p>
          <div className="mt-2 flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2">
            <code className="flex-1 break-all text-sm text-brand-900">{link}</code>
            <button onClick={() => copyText(link).then((ok) => flash(ok ? t("owner.linkCopied") : t("owner.copyFailedManual")))} className="btn-outline shrink-0 px-3 py-1.5"><IconCopy width={15} height={15} /> {t("owner.copy")}</button>
            <a href={link} target="_blank" rel="noreferrer" className="btn-outline shrink-0 px-3 py-1.5"><IconLink width={15} height={15} /> {t("owner.open")}</a>
          </div>
          {accessCode && (
            <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <span className="text-sm text-slate-800">{t("owner.codeReminder")}: <b className="font-mono">{accessCode}</b></span>
              <button onClick={() => copyText(accessCode).then((ok) => flash(ok ? t("owner.linkCopied") : t("owner.copyFailedManual")))} className="btn-outline shrink-0 px-2.5 py-1 text-xs"><IconCopy width={13} height={13} /></button>
            </div>
          )}
          <div className="mt-5 flex gap-2">
            <button onClick={() => { setLink(""); setSelected(null); setValues({}); setClient({ client_name: "", client_phone: "" }); setAccessCode(""); setSignatureRequired(true); setExcluded([]); }} className="btn-outline">{t("owner.createAnother")}</button>
            <button onClick={goList} className="btn-primary">{t("owner.goToContracts")}</button>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader title={t("owner.newContractTitle")} subtitle={t("owner.newContractSubtitle")} />
      {templates.length === 0 ? (
        <EmptyState Icon={IconFile} title={t("owner.noTemplateTitle")} subtitle={t("owner.noTemplateSubtitle")} />
      ) : (
        <div className="card max-w-xl">
          <label className="label">{t("owner.template")}</label>
          <div className="max-h-96 space-y-2 overflow-y-auto">
            {templates.map((tpl: any) => {
              const on = selected?.id === tpl.id;
              return (
                <button
                  type="button"
                  key={tpl.id}
                  onClick={() => { setSelected(tpl); setValues({}); setExcluded([]); }}
                  className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition ${on ? "border-brand bg-brand/5 ring-1 ring-brand/30" : "border-slate-200 hover:border-brand hover:bg-slate-50"}`}
                >
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${on ? "bg-brand text-white" : "bg-slate-100 text-slate-500"}`}><IconFile width={18} height={18} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-brand-900">{tpl.title}</span>
                    <span className="block text-xs text-slate-400">{(tpl.variables || []).length} {t("owner.fieldsCount")}</span>
                  </span>
                  {on && <IconCheckCircle width={20} height={20} className="shrink-0 text-brand" />}
                </button>
              );
            })}
          </div>

          {selected && (
            <form onSubmit={submit} className="mt-5 space-y-3">
              {ownerVars.length > 0 && <p className="kicker">{t("owner.fieldsYouFill")}</p>}
              {ownerVars.map((v: any) => (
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
                    />
                  )}
                </div>
              ))}
              {ownerVars.length === 0 && <p className="text-sm text-slate-400">{t("owner.noOwnerFields")}</p>}

              {/* Optional sections — owner chooses whether to include each */}
              {optSections.length > 0 && (
                <>
                  <div className="divider my-2" />
                  <p className="kicker">{t("owner.optionalSections")}</p>
                  {optSections.map((s: any) => {
                    const on = !excluded.includes(s.key);
                    return (
                      <div key={s.key} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50/60 px-3 py-2.5">
                        <span className="text-sm font-medium text-slate-700">◈ {s.label}</span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={on}
                          onClick={() => setExcluded((ex) => on ? [...ex, s.key] : ex.filter((k) => k !== s.key))}
                          className={`relative h-6 w-11 shrink-0 rounded-full transition ${on ? "bg-brand" : "bg-slate-300"}`}
                        >
                          <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`} />
                        </button>
                      </div>
                    );
                  })}
                </>
              )}
              <div className="divider my-2" />
              <p className="kicker">{t("owner.clientOptional")}</p>
              <div className="grid grid-cols-2 gap-3">
                <input className="input" placeholder={t("owner.clientNamePlaceholder")} value={client.client_name} onChange={(e) => setClient({ ...client, client_name: e.target.value })} />
                <div className="flex">
                  <span className="flex items-center rounded-l-lg border border-r-0 border-slate-300 bg-slate-50 px-3 text-sm text-slate-500">+998</span>
                  <input className="input rounded-l-none" inputMode="numeric" placeholder="901234567" value={client.client_phone.replace(/^\+998/, "")} onChange={(e) => { const d = e.target.value.replace(/\D/g, "").slice(0, 9); setClient({ ...client, client_phone: d ? `+998${d}` : "" }); }} />
                </div>
              </div>
              <div className="divider my-2" />
              <div>
                <label className="label">{t("owner.accessCode")}</label>
                <input className="input" placeholder={t("owner.accessCodePlaceholder")} value={accessCode} onChange={(e) => setAccessCode(e.target.value)} />
                <p className="hint">{t("owner.accessCodeHint")}</p>
              </div>
              <div className="divider my-2" />
              <div className="flex items-start justify-between gap-3 rounded-xl bg-slate-50 p-3">
                <div>
                  <p className="text-sm font-medium text-slate-700">{t("owner.signatureRequired")}</p>
                  <p className="hint mt-0.5">{signatureRequired ? t("owner.signatureRequiredOn") : t("owner.signatureRequiredOff")}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={signatureRequired}
                  onClick={() => setSignatureRequired((v) => !v)}
                  className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition ${signatureRequired ? "bg-brand" : "bg-slate-300"}`}
                >
                  <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${signatureRequired ? "left-[22px]" : "left-0.5"}`} />
                </button>
              </div>
              <button className="btn-primary mt-2 w-full py-3" disabled={busy}>{busy ? t("owner.creating") : <><IconLink width={16} height={16} /> {t("owner.createLink")}</>}</button>
            </form>
          )}
        </div>
      )}
    </>
  );
}

function SignatureSection({ flash }: any) {
  const { t } = useI18n();
  const [current, setCurrent] = useState<{ signature_image: string | null; seal_image: string | null; logo_image: string | null }>({ signature_image: null, seal_image: null, logo_image: null });
  const [redraw, setRedraw] = useState(false);

  async function reload() {
    try { setCurrent(await api("/contracts/seal/me")); } catch {}
  }
  useEffect(() => { reload(); }, []);

  async function saveSignature(dataUrl: string | null) {
    if (!dataUrl) return;
    try {
      await api("/contracts/seal/me", { method: "PUT", body: { signature_image: dataUrl } });
      await reload();
      setRedraw(false);
      flash(t("owner.signatureSaved"));
    } catch (e: any) { flash(t(e.message), "error"); }
  }

  function onSealFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        await api("/contracts/seal/me", { method: "PUT", body: { seal_image: reader.result } });
        await reload();
        flash(t("owner.sealSaved"));
      } catch (e: any) { flash(t(e.message), "error"); }
    };
    reader.readAsDataURL(file);
  }

  function onLogoFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        await api("/contracts/seal/me", { method: "PUT", body: { logo_image: reader.result } });
        await reload();
        flash(t("owner.logoSaved"));
      } catch (e: any) { flash(t(e.message), "error"); }
    };
    reader.readAsDataURL(file);
  }

  return (
    <>
      <PageHeader title={t("owner.signatureAndSealTitle")} subtitle={t("owner.signatureAndSealSubtitle")} />
      <div className="grid gap-5 md:grid-cols-2">
        {/* Signature */}
        <div className="card">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-700">
            <IconSignature width={18} height={18} className="text-brand" /> {t("owner.signature")}
            {current.signature_image && !redraw && <span className="badge ml-auto bg-emerald-50 text-emerald-700"><IconCheckCircle width={13} height={13} /> {t("owner.saved")}</span>}
          </div>

          {current.signature_image && !redraw ? (
            <div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={current.signature_image} alt={t("owner.savedSignatureAlt")} className="h-44 w-full rounded-xl border border-slate-200 bg-white object-contain p-2" />
              <button onClick={() => setRedraw(true)} className="btn-outline mt-3 w-full">{t("owner.redraw")}</button>
            </div>
          ) : (
            <>
              <SignaturePad onChange={saveSignature} />
              {redraw && current.signature_image && (
                <button onClick={() => setRedraw(false)} className="btn-ghost mt-1 px-2 py-1 text-xs">{t("owner.cancelKeepOld")}</button>
              )}
              <p className="hint mt-2">{t("owner.signatureHint")}</p>
            </>
          )}
        </div>

        {/* Stamp */}
        <div className="card">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-700">
            <IconStamp width={18} height={18} className="text-brand" /> {t("owner.seal")}
            {current.seal_image && <span className="badge ml-auto bg-emerald-50 text-emerald-700"><IconCheckCircle width={13} height={13} /> {t("owner.saved")}</span>}
          </div>

          {current.seal_image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={current.seal_image} alt={t("owner.sealAlt")} className="mx-auto h-44 rounded-xl border border-slate-200 bg-white object-contain p-2" />
          ) : (
            <div className="flex h-44 items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 text-sm text-slate-400">
              {t("owner.sealNotUploaded")}
            </div>
          )}
          <label className="btn-outline mt-3 w-full cursor-pointer">
            <IconStamp width={16} height={16} /> {current.seal_image ? t("owner.replaceSeal") : t("owner.uploadSeal")}
            <input type="file" accept="image/png,image/jpeg" className="hidden" onChange={onSealFile} />
          </label>
          <p className="hint mt-2">{t("owner.sealHint")}</p>
        </div>

        {/* Logo */}
        <div className="card">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-700">
            <IconFile width={18} height={18} className="text-brand" /> {t("owner.logo")}
            {current.logo_image && <span className="badge ml-auto bg-emerald-50 text-emerald-700"><IconCheckCircle width={13} height={13} /> {t("owner.saved")}</span>}
          </div>
          {current.logo_image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={current.logo_image} alt={t("owner.logo")} className="mx-auto h-44 rounded-xl border border-slate-200 bg-white object-contain p-2" />
          ) : (
            <div className="flex h-44 items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 text-sm text-slate-400">
              {t("owner.logoNotUploaded")}
            </div>
          )}
          <label className="btn-outline mt-3 w-full cursor-pointer">
            <IconFile width={16} height={16} /> {current.logo_image ? t("owner.replaceLogo") : t("owner.uploadLogo")}
            <input type="file" accept="image/png,image/jpeg" className="hidden" onChange={onLogoFile} />
          </label>
          <p className="hint mt-2">{t("owner.logoHint")}</p>
        </div>
      </div>
    </>
  );
}
