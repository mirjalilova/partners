"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import DashboardShell, { EmptyState, PageHeader, StatCard } from "@/components/DashboardShell";
import StatusBadge from "@/components/StatusBadge";
import TemplateBuilder from "@/components/TemplateBuilder";
import {
  IconArrowRight,
  IconBuilding,
  IconCheckCircle,
  IconCopy,
  IconEdit,
  IconEye,
  IconFile,
  IconPlus,
  IconShield,
  IconTag,
  IconTrash,
  IconUsers,
  IconXCircle,
} from "@/components/icons";
import { ADMIN_NAV } from "@/components/navConfig";
import { API_URL, api, logout } from "@/lib/api";
import { copyText } from "@/lib/clipboard";
import { fmtDateTime } from "@/lib/format";
import { useI18n } from "@/lib/i18n";

const NAV = ADMIN_NAV;

export default function AdminDashboard() {
  const { t } = useI18n();
  const router = useRouter();
  const [active, setActive] = useState(() =>
    typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("tab") || "overview" : "overview"
  );
  const [businesses, setBusinesses] = useState<any[]>([]);
  const [contracts, setContracts] = useState<any[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);
  const [toast, setToast] = useState<{ msg: string; kind: "success" | "error" } | null>(null);

  async function load() {
    try {
      setBusinesses(await api("/admin/businesses"));
      setContracts(await api("/admin/contracts"));
      setTemplates(await api("/templates"));
    } catch (e: any) {
      if (String(e.message).includes("401") || String(e.message).includes("Avtorizatsiya")) router.push("/admin/login");
    }
  }
  useEffect(() => {
    load();
  }, []);

  function flash(m: string, kind: "success" | "error" = "success") {
    setToast({ msg: m, kind });
    setTimeout(() => setToast(null), 4000);
  }

  const completed = contracts.filter((c) => c.status === "completed").length;

  return (
    <DashboardShell role="admin" userLabel="admin@contract.flow" nav={NAV} active={active} onNav={setActive} onLogout={logout}>
      {toast && (
        <div className={`mb-4 flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm ${toast.kind === "error" ? "border-red-200 bg-red-50 text-red-700" : "border-emerald-200 bg-emerald-50 text-emerald-700"}`}>
          {toast.kind === "error" ? <IconXCircle width={16} height={16} /> : <IconCheckCircle width={16} height={16} />} {toast.msg}
        </div>
      )}

      {active === "overview" && (
        <>
          <PageHeader title={t("admin.overview.title")} subtitle={t("admin.overview.subtitle")} />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label={t("admin.stat.partners")} value={businesses.length} Icon={IconBuilding} tone="brand" onClick={() => setActive("businesses")} />
            <StatCard label={t("admin.stat.templates")} value={templates.length} Icon={IconFile} tone="violet" onClick={() => setActive("businesses")} />
            <StatCard label={t("admin.stat.totalContracts")} value={contracts.length} Icon={IconUsers} tone="amber" onClick={() => setActive("contracts")} />
            <StatCard label={t("admin.stat.completed")} value={completed} Icon={IconCheckCircle} tone="emerald" onClick={() => setActive("contracts")} />
          </div>
          <div className="mt-6">
            <h2 className="mb-3 text-sm font-semibold text-slate-700">{t("admin.overview.recentContracts")}</h2>
            <ContractsTable contracts={contracts.slice(0, 5)} businesses={businesses} flash={flash} />
          </div>
        </>
      )}

      {active === "businesses" && (
        <PartnersSection businesses={businesses} templates={templates} contracts={contracts} onChange={load} flash={flash} />
      )}

      {active === "contracts" && (
        <>
          <PageHeader title={t("admin.contracts.title")} subtitle={t("admin.contracts.subtitle")} />
          <ContractsTable contracts={contracts} businesses={businesses} flash={flash} />
        </>
      )}

      {active === "tariffs" && <TariffsSection flash={flash} />}
    </DashboardShell>
  );
}

const EMPTY_TIER = { name: "", name_ru: "", name_en: "", price_1mo: 0, price_3mo: 0, price_1yr: 0, is_popular: false, is_active: true, sort_order: 0, features: "", features_ru: "", features_en: "" };
const uzs = (n: any) => Number(n || 0).toLocaleString("ru-RU").replace(/,/g, " ");
const FLANGS = [{ k: "uz", label: "🇺🇿 UZ", nameF: "name", featF: "features" }, { k: "ru", label: "🇷🇺 RU", nameF: "name_ru", featF: "features_ru" }, { k: "en", label: "🇬🇧 EN", nameF: "name_en", featF: "features_en" }] as const;

function TariffsSection({ flash }: { flash: (m: string, k?: "success" | "error") => void }) {
  const { t } = useI18n();
  const [tiers, setTiers] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState<any>(EMPTY_TIER);
  const [flang, setFlang] = useState<"uz" | "ru" | "en">("uz");
  const [err, setErr] = useState("");

  async function load() {
    try { setTiers(await api("/admin/tiers")); } catch (e: any) { flash(t(e.message), "error"); }
  }
  useEffect(() => { load(); }, []);

  function openNew() { setEditId(null); setForm(EMPTY_TIER); setFlang("uz"); setErr(""); setOpen(true); }
  function openEdit(tr: any) {
    setEditId(tr.id);
    setForm({
      ...tr,
      name_ru: tr.name_ru || "", name_en: tr.name_en || "",
      features: (tr.features || []).join("\n"),
      features_ru: (tr.features_ru || []).join("\n"),
      features_en: (tr.features_en || []).join("\n"),
    });
    setFlang("uz"); setErr(""); setOpen(true);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    if (!form.name.trim()) return setErr(t("admin.tariffs.errName"));
    const lines = (s: any) => String(s || "").split("\n").map((x: string) => x.trim()).filter(Boolean);
    const body = {
      name: form.name.trim(),
      name_ru: form.name_ru?.trim() || null,
      name_en: form.name_en?.trim() || null,
      price_1mo: Number(form.price_1mo) || 0,
      price_3mo: Number(form.price_3mo) || 0,
      price_1yr: Number(form.price_1yr) || 0,
      is_popular: !!form.is_popular,
      is_active: !!form.is_active,
      sort_order: Number(form.sort_order) || 0,
      features: lines(form.features),
      features_ru: form.features_ru?.trim() ? lines(form.features_ru) : null,
      features_en: form.features_en?.trim() ? lines(form.features_en) : null,
    };
    try {
      if (editId) await api(`/admin/tiers/${editId}`, { method: "PUT", body });
      else await api("/admin/tiers", { method: "POST", body });
      setOpen(false); await load();
      flash(editId ? t("admin.tariffs.updated") : t("admin.tariffs.created"));
    } catch (e: any) { setErr(t(e.message)); }
  }

  async function remove(tr: any) {
    if (!window.confirm(t("admin.tariffs.deleteConfirm"))) return;
    try { await api(`/admin/tiers/${tr.id}`, { method: "DELETE" }); await load(); flash(t("admin.tariffs.deleted")); }
    catch (e: any) { flash(t(e.message), "error"); }
  }

  return (
    <>
      <PageHeader
        title={t("admin.tariffs.title")}
        subtitle={t("admin.tariffs.subtitle")}
        action={<button onClick={openNew} className="btn-primary"><IconPlus width={16} height={16} /> {t("admin.tariffs.new")}</button>}
      />

      {tiers.length === 0 ? (
        <EmptyState Icon={IconTag} title={t("admin.tariffs.empty")} subtitle={t("admin.tariffs.emptySub")} />
      ) : (
        <div className="panel divide-y divide-slate-100 overflow-hidden">
          {tiers.map((tr: any) => (
            <div key={tr.id} className="flex items-center gap-4 px-5 py-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand"><IconTag width={18} height={18} /></span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold text-brand-900">{tr.name}</h3>
                  {tr.is_popular && <span className="badge bg-brand/10 text-brand">{t("owner.subPopular")}</span>}
                  {!tr.is_active && <span className="badge bg-slate-100 text-slate-500">{t("admin.tariffs.inactive")}</span>}
                </div>
                <div className="mt-0.5 text-xs text-slate-400">
                  {t("owner.plan1mo")}: {uzs(tr.price_1mo)} · {t("owner.plan3mo")}: {uzs(tr.price_3mo)} · {t("owner.plan1yr")}: {uzs(tr.price_1yr)} · {(tr.features || []).length} {t("admin.tariffs.features")}
                </div>
              </div>
              <button onClick={() => openEdit(tr)} className="btn-outline px-2.5 py-1.5 text-xs"><IconEdit width={14} height={14} /></button>
              <button onClick={() => remove(tr)} className="btn-outline px-2.5 py-1.5 text-xs text-red-600 hover:border-red-300"><IconTrash width={14} height={14} /></button>
            </div>
          ))}
        </div>
      )}

      {open && (
        <Modal title={editId ? t("admin.tariffs.edit") : t("admin.tariffs.new")} onClose={() => setOpen(false)}>
          <form onSubmit={save} className="space-y-3">
            <div className="grid grid-cols-3 gap-3">
              <Field label={`${t("owner.plan1mo")} (${t("owner.subSum")})`}><input className="input" type="number" min={0} value={form.price_1mo} onChange={(e) => setForm({ ...form, price_1mo: e.target.value })} /></Field>
              <Field label={`${t("owner.plan3mo")} (${t("owner.subSum")})`}><input className="input" type="number" min={0} value={form.price_3mo} onChange={(e) => setForm({ ...form, price_3mo: e.target.value })} /></Field>
              <Field label={`${t("owner.plan1yr")} (${t("owner.subSum")})`}><input className="input" type="number" min={0} value={form.price_1yr} onChange={(e) => setForm({ ...form, price_1yr: e.target.value })} /></Field>
            </div>

            {/* Name + features per language */}
            <div className="rounded-xl border border-slate-200 p-3">
              <div className="mb-3 flex gap-1.5">
                {FLANGS.map((fl) => (
                  <button type="button" key={fl.k} onClick={() => setFlang(fl.k)} className={`rounded-md px-3 py-1 text-xs font-semibold transition ${flang === fl.k ? "bg-brand text-white" : "border border-slate-200 text-slate-500 hover:text-brand"}`}>{fl.label}</button>
                ))}
              </div>
              {(() => {
                const fl = FLANGS.find((x) => x.k === flang)!;
                return (
                  <div className="space-y-3">
                    <Field label={`${t("admin.tariffs.name")} (${flang.toUpperCase()})`}>
                      <input className="input" value={form[fl.nameF] || ""} onChange={(e) => setForm({ ...form, [fl.nameF]: e.target.value })} placeholder={flang === "uz" ? "Basic / Pro / Max" : ""} />
                    </Field>
                    <Field label={`${t("admin.tariffs.featuresLabel")} (${flang.toUpperCase()})`}>
                      <textarea className="input min-h-[130px]" value={form[fl.featF] || ""} onChange={(e) => setForm({ ...form, [fl.featF]: e.target.value })} placeholder={t("admin.tariffs.featuresHint")} />
                    </Field>
                  </div>
                );
              })()}
              <p className="hint mt-1">{t("admin.tariffs.i18nHint")}</p>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" className="h-4 w-4 accent-brand" checked={form.is_popular} onChange={(e) => setForm({ ...form, is_popular: e.target.checked })} /> {t("admin.tariffs.popular")}</label>
              <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" className="h-4 w-4 accent-brand" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} /> {t("admin.tariffs.active")}</label>
              <div className="flex items-center gap-2 text-sm text-slate-700">{t("admin.tariffs.order")} <input className="input w-16 py-1" type="number" value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: e.target.value })} /></div>
            </div>
            {err && <p className="text-sm text-red-600">{err}</p>}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setOpen(false)} className="btn-outline">{t("admin.form.cancel")}</button>
              <button className="btn-primary">{t("admin.form.save")}</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

function ContractsTable({ contracts, businesses = [], flash }: { contracts: any[]; businesses?: any[]; flash?: (m: string) => void }) {
  const { t } = useI18n();
  const [detailId, setDetailId] = useState<number | null>(null);
  const partnerName = (id: number) => businesses.find((b: any) => b.id === id)?.name || "—";
  if (contracts.length === 0)
    return <EmptyState Icon={IconUsers} title={t("admin.contracts.empty")} subtitle={t("admin.contracts.emptySub")} />;
  return (
    <>
      <div className="panel overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <th className="px-5 py-3">{t("admin.table.partner")}</th>
              <th className="px-5 py-3">{t("admin.table.client")}</th>
              <th className="px-5 py-3">{t("admin.table.contractId")}</th>
              <th className="px-5 py-3">{t("admin.table.phone")}</th>
              <th className="px-5 py-3">{t("admin.table.status")}</th>
              <th className="px-5 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {contracts.map((c) => (
              <tr key={c.id} onClick={() => setDetailId(c.id)} className="cursor-pointer border-b border-slate-100 last:border-0 transition hover:bg-slate-50">
                <td className="px-5 py-3.5 font-medium text-brand-900">{partnerName(c.business_id)}</td>
                <td className="px-5 py-3.5 font-medium text-slate-800">{c.client_name || "—"}</td>
                <td className="px-5 py-3.5 font-mono text-sm text-slate-600">{c.public_id || `#${c.id}`}</td>
                <td className="px-5 py-3.5 text-slate-500">{c.client_phone || "—"}</td>
                <td className="px-5 py-3.5"><StatusBadge status={c.status} /></td>
                <td className="px-5 py-3.5 text-right text-xs font-medium text-brand">{t("admin.table.details")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {detailId !== null && <ContractDetailModal contractId={detailId} onClose={() => setDetailId(null)} flash={flash} />}
    </>
  );
}

const CONTRACT_STEPS = [
  { key: "draft", tkey: "admin.step.draft" },
  { key: "sent", tkey: "admin.step.sent" },
  { key: "viewed", tkey: "admin.step.viewed" },
  { key: "client_signed", tkey: "admin.step.clientSigned" },
  { key: "owner_confirmed", tkey: "admin.step.ownerConfirmed" },
  { key: "completed", tkey: "admin.step.completed" },
];
const AUDIT_KEY: Record<string, string> = {
  contract_created: "admin.audit.contractCreated",
  viewed: "admin.audit.viewed",
  client_signed: "admin.audit.clientSigned",
  owner_approved: "admin.audit.ownerApproved",
  owner_confirmed: "admin.audit.ownerConfirmed",
  pdf_downloaded: "admin.audit.pdfDownloaded",
  qr_verified: "admin.audit.qrVerified",
  contract_revoked: "admin.audit.contractRevoked",
};

function ContractDetailModal({ contractId, onClose, flash }: { contractId: number; onClose: () => void; flash?: (m: string) => void }) {
  const { t } = useI18n();
  const [d, setD] = useState<any | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    api(`/admin/contracts/${contractId}`).then(setD).catch((e) => setErr(t(e.message)));
  }, [contractId]);

  const fmt = (dt: string | null) => fmtDateTime(dt);
  const stepIdx = d ? CONTRACT_STEPS.findIndex((s) => s.key === d.status) : -1;
  const isRevoked = d?.status === "revoked";
  const labelOf = (key: string) => (d?.variables || []).find((v: any) => v.key === key)?.label || key;

  function ValueList({ values }: { values: Record<string, any> }) {
    const entries = Object.entries(values || {}).filter(([, v]) => v !== "" && v != null);
    if (entries.length === 0) return <p className="text-sm text-slate-400">{t("admin.detail.noData")}</p>;
    return (
      <div className="space-y-1.5">
        {entries.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-3 text-sm">
            <span className="text-slate-500">{labelOf(k)}</span>
            <span className="text-right font-medium text-brand-900">{String(v)}</span>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-brand-900/40 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="my-6 w-full max-w-3xl rounded-2xl bg-white shadow-lift" onClick={(e) => e.stopPropagation()}>
        {!d && !err && <div className="p-10 text-center text-slate-400">{t("admin.detail.loading")}</div>}
        {err && <div className="p-10 text-center text-red-600">{err}</div>}
        {d && (
          <div>
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-6">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-lg font-bold text-brand-900">{d.public_id || `#${d.id}`}</span>
                  <StatusBadge status={d.status} />
                </div>
                <p className="mt-1 text-sm text-slate-500">{d.template_title} · {d.business_name}</p>
              </div>
              <button onClick={onClose} className="btn-ghost px-2 py-1 text-slate-400">✕</button>
            </div>

            <div className="space-y-6 p-6">
              {/* Timeline / revoked */}
              {isRevoked ? (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {t("admin.detail.revokedPre")} <b>{t("admin.detail.revokedBold")}</b>{d.revoked_at ? ` — ${fmt(d.revoked_at)}` : ""}. {t("admin.detail.revokedPost")}
                </div>
              ) : (
                <div className="flex items-center gap-1 overflow-x-auto">
                  {CONTRACT_STEPS.map((s, i) => {
                    // The terminal "completed" status means the final step is DONE, not "current"
                    const isFinal = d.status === "completed";
                    const done = i < stepIdx || (i === stepIdx && isFinal);
                    const current = i === stepIdx && !isFinal;
                    return (
                      <div key={s.key} className="flex flex-1 items-center gap-1">
                        <div className="flex flex-col items-center">
                          <div className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${done ? "bg-emerald-500 text-white" : current ? "bg-brand text-white" : "bg-slate-200 text-slate-400"}`}>{done ? "✓" : i + 1}</div>
                          <span className={`mt-1 whitespace-nowrap text-[10px] ${i <= stepIdx ? "font-medium text-brand-900" : "text-slate-400"}`}>{t(s.tkey)}</span>
                        </div>
                        {i < CONTRACT_STEPS.length - 1 && <span className={`h-0.5 flex-1 ${done ? "bg-emerald-400" : "bg-slate-200"}`} />}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Action buttons */}
              {d.public_id && (
                <div className="flex flex-wrap gap-2">
                  {d.has_pdf && <a href={`${API_URL}/verify/${d.public_id}/pdf?code=${d.verification_code || ""}`} target="_blank" className="btn-outline px-3 py-1.5 text-xs"><IconFile width={14} height={14} /> PDF</a>}
                  <a href={`/verify/${d.public_id}`} target="_blank" className="btn-outline px-3 py-1.5 text-xs"><IconShield width={14} height={14} /> {t("admin.detail.verification")}</a>
                </div>
              )}

              {/* Parties */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                  <p className="kicker mb-2">{t("admin.detail.ownerEntered")}</p>
                  <ValueList values={d.owner_values} />
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                  <p className="kicker mb-2">{t("admin.detail.client")}</p>
                  <div className="mb-2 space-y-1.5 border-b border-slate-200 pb-2 text-sm">
                    <div className="flex justify-between gap-3"><span className="text-slate-500">{t("admin.detail.fio")}</span><span className="font-medium text-brand-900">{d.client_name || "—"}</span></div>
                    <div className="flex justify-between gap-3"><span className="text-slate-500">{t("admin.detail.phone")}</span><span className="font-medium text-brand-900">{d.client_phone || "—"}</span></div>
                  </div>
                  <ValueList values={d.client_values} />
                </div>
              </div>

              {/* Signatures */}
              {(d.client_signature || d.owner_signature || d.owner_seal) && (
                <div>
                  <p className="kicker mb-2">{t("admin.detail.signatures")}</p>
                  <div className="grid gap-4 sm:grid-cols-3">
                    {d.client_signature && <SignBox label={t("admin.detail.clientSignature")} src={d.client_signature} />}
                    {d.owner_signature && <SignBox label={t("admin.detail.ownerSignature")} src={d.owner_signature} />}
                    {d.owner_seal && <SignBox label={t("admin.detail.seal")} src={d.owner_seal} />}
                  </div>
                </div>
              )}

              {/* Authenticity */}
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="kicker mb-2">{t("admin.detail.authenticity")}</p>
                <div className="grid gap-2 text-sm sm:grid-cols-2">
                  <div className="flex justify-between gap-3"><span className="text-slate-500">{t("admin.detail.contractIdLabel")}</span><span className="font-mono font-medium text-brand-900">{d.public_id || "—"}</span></div>
                  <div className="flex justify-between gap-3"><span className="text-slate-500">{t("admin.detail.verificationCode")}</span><span className="font-mono font-medium text-brand-900">{d.verification_code || "—"}</span></div>
                  <div className="flex justify-between gap-3"><span className="text-slate-500">{t("admin.detail.approved")}</span><span className="font-medium text-brand-900">{fmt(d.approved_at)}</span></div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-slate-500">SHA-256</span>
                    {d.pdf_sha256 ? <button onClick={() => copyText(d.pdf_sha256).then((ok) => flash?.(ok ? t("admin.toast.hashCopied") : t("admin.toast.copyFailed")))} className="font-mono text-xs text-brand hover:underline" title={t("admin.detail.copy")}>{d.pdf_sha256.slice(0, 20)}…</button> : <span>—</span>}
                  </div>
                </div>
              </div>

              {/* Audit trail */}
              <div>
                <p className="kicker mb-2">{t("admin.detail.auditTrail")} ({d.audit.length})</p>
                <div className="overflow-hidden rounded-xl border border-slate-200">
                  <table className="w-full text-sm">
                    <thead><tr className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500"><th className="px-4 py-2">{t("admin.detail.action")}</th><th className="px-4 py-2">{t("admin.detail.ip")}</th><th className="px-4 py-2">{t("admin.detail.date")}</th></tr></thead>
                    <tbody>
                      {d.audit.map((a: any, i: number) => (
                        <tr key={i} className="border-t border-slate-100">
                          <td className="px-4 py-2 font-medium text-brand-900">{AUDIT_KEY[a.action] ? t(AUDIT_KEY[a.action]) : a.action}</td>
                          <td className="px-4 py-2 text-slate-500">{a.ip || "—"}</td>
                          <td className="px-4 py-2 text-slate-500">{fmt(a.created_at)}</td>
                        </tr>
                      ))}
                      {d.audit.length === 0 && <tr><td colSpan={3} className="px-4 py-3 text-center text-slate-400">{t("admin.detail.noLog")}</td></tr>}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function SignBox({ label, src }: { label: string; src: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-2 text-center">
      <img src={src} alt={label} className="mx-auto h-24 object-contain" />
      <p className="mt-1 text-xs text-slate-500">{label}</p>
    </div>
  );
}

function PartnersSection({ businesses, templates, contracts, onChange, flash }: any) {
  const { t } = useI18n();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<any | null>(null);
  const [subtab, setSubtab] = useState<"templates" | "contracts">("templates");
  const [building, setBuilding] = useState(false);
  const [preview, setPreview] = useState<any | null>(null);
  const [editTemplate, setEditTemplate] = useState<any | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState<any>({ name: "", owner_full_name: "", owner_email: "", owner_phone: "", owner_position: "", owner_password: "" });
  const [showPass, setShowPass] = useState(false);
  const [biz, setBiz] = useState({ name: "", owner_full_name: "", owner_email: "", owner_password: "", owner_phone: "" });
  const [err, setErr] = useState("");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"az" | "created" | "templates" | "contracts">("az");
  const [page, setPage] = useState(0);
  const PAGE_SIZE = 10;

  function copy(text: string, what: string) {
    copyText(text).then((ok) => flash(ok ? `${what} ${t("admin.toast.copiedSuffix")}` : t("admin.toast.copyFailed")));
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    try {
      const fresh = await api(`/admin/businesses/${selectedId}`, { method: "PATCH", body: editForm });
      setDetail(fresh);
      setEditOpen(false);
      onChange(); flash(t("admin.toast.partnerUpdated"));
    } catch (e: any) { setErr(t(e.message)); }
  }

  async function openPartner(id: number) {
    setSelectedId(id); setSubtab("templates"); setBuilding(false); setShowPass(false); setDetail(null);
    try { setDetail(await api(`/admin/businesses/${id}`)); } catch (e: any) { flash(t(e.message), "error"); }
  }

  async function setStatus(status: string) {
    try {
      const fresh = await api(`/admin/businesses/${selectedId}`, { method: "PATCH", body: { status } });
      setDetail(fresh);
      onChange();
      flash(t("admin.toast.statusUpdated"));
    } catch (e: any) { flash(t(e.message), "error"); }
  }
  function back() { setSelectedId(null); setDetail(null); setBuilding(false); }

  async function createPartner(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    try {
      await api("/admin/businesses", { method: "POST", body: biz });
      setBiz({ name: "", owner_full_name: "", owner_email: "", owner_password: "", owner_phone: "" });
      setCreateOpen(false);
      onChange(); flash(t("admin.toast.partnerCreated"));
    } catch (e: any) { setErr(t(e.message)); }
  }

  // ---------- LIST VIEW ----------
  if (selectedId === null) {
    return (
      <>
        <PageHeader
          title={t("admin.partners.title")}
          subtitle={t("admin.partners.subtitle")}
          action={<button onClick={() => { setErr(""); setCreateOpen(true); }} className="btn-primary"><IconPlus width={16} height={16} /> {t("admin.partners.new")}</button>}
        />
        {businesses.length === 0 ? (
          <EmptyState Icon={IconBuilding} title={t("admin.partners.empty")} subtitle={t("admin.partners.emptySub")} />
        ) : (
          <>
            {/* Search + sort */}
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <div className="relative max-w-sm flex-1">
                <svg className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></svg>
                <input className="input pl-9" placeholder={t("admin.partners.search")} value={query} onChange={(e) => { setQuery(e.target.value); setPage(0); }} />
              </div>
              <select className="input max-w-[220px]" value={sort} onChange={(e) => { setSort(e.target.value as any); setPage(0); }} title={t("admin.partners.sortBy")}>
                <option value="az">{t("admin.partners.sortAz")}</option>
                <option value="created">{t("admin.partners.sortCreated")}</option>
                <option value="templates">{t("admin.partners.sortTemplates")}</option>
                <option value="contracts">{t("admin.partners.sortContracts")}</option>
              </select>
            </div>
            {(() => {
              const withCounts = businesses
                .filter((b: any) => (b.name || "").toLowerCase().includes(query.trim().toLowerCase()))
                .map((b: any) => ({
                  ...b,
                  _tc: templates.filter((tp: any) => tp.business_id === b.id).length,
                  _cc: contracts.filter((c: any) => c.business_id === b.id).length,
                }));
              const sorted = withCounts.sort((a: any, b: any) => {
                if (sort === "az") return (a.name || "").localeCompare(b.name || "");
                if (sort === "created") return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
                if (sort === "templates") return b._tc - a._tc;
                if (sort === "contracts") return b._cc - a._cc;
                return 0;
              });
              if (sorted.length === 0)
                return <div className="panel px-5 py-10 text-center text-sm text-slate-400">{t("admin.partners.noResults")}</div>;
              const totalPages = Math.ceil(sorted.length / PAGE_SIZE);
              const safePage = Math.min(page, totalPages - 1);
              const pageItems = sorted.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);
              return (
                <>
                  <div className="panel divide-y divide-slate-100 overflow-hidden">
                    {pageItems.map((b: any, i: number) => {
                      const num = safePage * PAGE_SIZE + i + 1;
                      const st = b.status || "active";
                      const stCls = st === "active" ? "bg-emerald-50 text-emerald-700" : st === "suspended" ? "bg-amber-100 text-amber-800" : "bg-red-50 text-red-700";
                      return (
                        <button key={b.id} onClick={() => openPartner(b.id)} className="flex w-full items-center gap-3 px-5 py-3.5 text-left transition hover:bg-slate-50">
                          <span className="w-6 shrink-0 text-center text-sm font-bold text-slate-300">{num}</span>
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand"><IconBuilding width={20} height={20} /></span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <h3 className="truncate font-semibold text-brand-900">{b.name}</h3>
                              <span className={`badge ${stCls}`}>{t(`admin.status.${st}`)}</span>
                            </div>
                            <div className="mt-0.5 text-xs text-slate-400">{b._tc} {t("admin.unit.templates")} · {b._cc} {t("admin.unit.contracts")}</div>
                          </div>
                          <span className="shrink-0 text-brand"><IconArrowRight width={18} height={18} /></span>
                        </button>
                      );
                    })}
                  </div>
                  {totalPages > 1 && (
                    <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
                      <button onClick={() => setPage(Math.max(0, safePage - 1))} disabled={safePage === 0} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm text-slate-600 transition hover:border-brand hover:text-brand disabled:opacity-40">‹</button>
                      {Array.from({ length: totalPages }).map((_, p) => (
                        <button key={p} onClick={() => setPage(p)} className={`min-w-9 rounded-lg px-2.5 py-1.5 text-sm font-semibold transition ${p === safePage ? "bg-brand text-white" : "border border-slate-200 text-slate-600 hover:border-brand hover:text-brand"}`}>{p + 1}</button>
                      ))}
                      <button onClick={() => setPage(Math.min(totalPages - 1, safePage + 1))} disabled={safePage === totalPages - 1} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm text-slate-600 transition hover:border-brand hover:text-brand disabled:opacity-40">›</button>
                    </div>
                  )}
                </>
              );
            })()}
          </>
        )}

        {createOpen && (
          <Modal title={t("admin.partners.new")} onClose={() => setCreateOpen(false)}>
            <form onSubmit={createPartner} className="space-y-3">
              <Field label={t("admin.form.partnerName")}><input className="input" value={biz.name} onChange={(e) => setBiz({ ...biz, name: e.target.value })} required /></Field>
              <Field label={t("admin.form.ownerFio")}><input className="input" value={biz.owner_full_name} onChange={(e) => setBiz({ ...biz, owner_full_name: e.target.value })} required /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label={t("admin.form.ownerEmail")}><input className="input" type="email" value={biz.owner_email} onChange={(e) => setBiz({ ...biz, owner_email: e.target.value })} required /></Field>
                <Field label={t("admin.form.phone")}><input className="input" value={biz.owner_phone} onChange={(e) => setBiz({ ...biz, owner_phone: e.target.value })} /></Field>
              </div>
              <Field label={t("admin.form.ownerPassword")}><input className="input" value={biz.owner_password} onChange={(e) => setBiz({ ...biz, owner_password: e.target.value })} required /></Field>
              {err && <p className="text-sm text-red-600">{err}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setCreateOpen(false)} className="btn-outline">{t("admin.form.cancel")}</button>
                <button className="btn-primary">{t("admin.form.create")}</button>
              </div>
            </form>
          </Modal>
        )}
      </>
    );
  }

  // ---------- DETAIL VIEW ----------
  const partner = businesses.find((b: any) => b.id === selectedId);
  const pTemplates = templates.filter((t: any) => t.business_id === selectedId);
  const pContracts = contracts.filter((c: any) => c.business_id === selectedId);
  const pass = detail?.owner_password;

  if (building) {
    const closeBuilder = () => { setBuilding(false); setEditTemplate(null); };
    return (
      <div className="fixed inset-0 z-50 flex flex-col bg-slate-50">
        <header className="flex shrink-0 items-center gap-3 border-b border-slate-200 bg-white px-4 py-3">
          <button onClick={closeBuilder} title={t("admin.form.close")} className="btn-ghost px-2.5 py-1.5 text-slate-500">✕</button>
          <div>
            <h1 className="font-bold text-brand-900">{editTemplate ? t("admin.builder.editTitle") : t("admin.builder.title")}</h1>
            <p className="text-xs text-slate-500">{partner?.name} — {t("admin.builder.subtitle")}</p>
          </div>
        </header>
        <div className="min-h-0 flex-1 overflow-hidden p-4">
          <TemplateBuilder businesses={businesses} lockedBusinessId={selectedId} editTemplate={editTemplate} fullscreen flash={flash}
            onCancel={closeBuilder} onSaved={() => { closeBuilder(); onChange(); }} />
        </div>
      </div>
    );
  }

  return (
    <>
      <button onClick={back} className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-brand hover:underline">{t("admin.detail.backToPartners")}</button>

      <div className="card mb-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-4">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand text-white"><IconBuilding width={26} height={26} /></span>
            <div>
              <h1 className="text-xl font-bold text-brand-900">{partner?.name}</h1>
              <div className="mt-1 flex flex-wrap gap-2">
                <span className="badge bg-brand/10 text-brand">ID #{selectedId}</span>
                <span className="badge bg-violet-50 text-violet-700">{pTemplates.length} {t("admin.unit.templates")}</span>
                <span className="badge bg-amber-50 text-amber-700">{pContracts.length} {t("admin.unit.contracts")}</span>
                {(() => {
                  const st = detail?.status || partner?.status || "active";
                  const cls = st === "active" ? "bg-emerald-50 text-emerald-700" : st === "suspended" ? "bg-amber-100 text-amber-800" : "bg-red-50 text-red-700";
                  return <span className={`badge ${cls}`}>{t(`admin.status.${st}`)}</span>;
                })()}
              </div>
            </div>
          </div>
          {detail && (
            <button onClick={() => { setEditForm({ name: partner?.name || "", owner_full_name: detail.owner_full_name || "", owner_email: detail.owner_email || "", owner_phone: detail.owner_phone || "", owner_position: detail.owner_position || "", owner_password: "" }); setEditOpen(true); }} className="btn-outline">
              <IconEdit width={15} height={15} /> {t("admin.form.edit")}
            </button>
          )}
        </div>

        {detail && (
          <div className="mt-5">
            <p className="kicker mb-2">{t("admin.status.title")}</p>
            <div className="flex flex-wrap items-center gap-2">
              {(["active", "suspended", "blocked"] as const).map((st) => {
                const on = (detail.status || "active") === st;
                const tone = st === "active" ? "border-emerald-300 bg-emerald-50 text-emerald-700" : st === "suspended" ? "border-amber-300 bg-amber-50 text-amber-800" : "border-red-300 bg-red-50 text-red-700";
                return (
                  <button
                    key={st}
                    onClick={() => !on && setStatus(st)}
                    disabled={on}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${on ? `${tone} cursor-default ring-2 ring-offset-1 ring-current/20` : "border-slate-200 text-slate-500 hover:border-brand hover:text-brand"}`}
                  >
                    {t(`admin.status.${st}`)}
                  </button>
                );
              })}
            </div>
            {(detail.status || "active") !== "active" && <p className="hint mt-1.5">{t("admin.status.blockedHint")}</p>}
          </div>
        )}

        {detail ? (
          <div className="mt-5">
            <p className="kicker mb-2">{t("admin.account.title")}</p>
            <div className="grid gap-2.5 rounded-xl border border-slate-200 bg-slate-50/60 p-4 sm:grid-cols-2">
              <DetailRow label={t("admin.account.fio")} value={detail.owner_full_name} onCopy={() => copy(detail.owner_full_name, t("admin.copyLabel.name"))} />
              <DetailRow label={t("admin.account.email")} value={detail.owner_email} onCopy={() => copy(detail.owner_email, t("admin.copyLabel.email"))} mono />
              <DetailRow label={t("admin.account.phone")} value={detail.owner_phone || "—"} onCopy={detail.owner_phone ? () => copy(detail.owner_phone, t("admin.copyLabel.phone")) : undefined} />
              <DetailRow label={t("admin.account.position")} value={detail.owner_position || "—"} />
              {pass && (
                <div className="flex items-center gap-2 sm:col-span-2">
                  <span className="w-24 shrink-0 text-sm text-slate-500">{t("admin.account.password")}</span>
                  <code className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-sm text-brand-900">{showPass ? pass : "•".repeat(Math.max(8, String(pass).length))}</code>
                  <button onClick={() => setShowPass((s) => !s)} className="btn-outline px-2.5 py-1.5"><IconEye width={15} height={15} /></button>
                  <button onClick={() => copy(pass, t("admin.copyLabel.password"))} className="btn-outline px-2.5 py-1.5"><IconCopy width={15} height={15} /></button>
                </div>
              )}
            </div>
          </div>
        ) : (
          <p className="mt-4 text-sm text-slate-400">{t("admin.account.loading")}</p>
        )}
      </div>

      <div className="mb-5 flex gap-1 border-b border-slate-200">
        {([["templates", `${t("admin.subtab.templates")} (${pTemplates.length})`], ["contracts", `${t("admin.subtab.contracts")} (${pContracts.length})`]] as const).map(([k, label]) => (
          <button key={k} onClick={() => setSubtab(k)}
            className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-medium transition ${subtab === k ? "border-brand text-brand" : "border-transparent text-slate-500 hover:text-slate-800"}`}>
            {label}
          </button>
        ))}
      </div>

      {subtab === "templates" && (
        <>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-700">{t("admin.templates.heading")}</h3>
            <button onClick={() => { setEditTemplate(null); setBuilding(true); }} className="btn-primary"><IconPlus width={16} height={16} /> {t("admin.templates.new")}</button>
          </div>
          {pTemplates.length === 0 ? (
            <EmptyState Icon={IconFile} title={t("admin.templates.empty")} subtitle={t("admin.templates.emptySub")} />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {pTemplates.map((tpl: any) => (
                <button key={tpl.id} onClick={() => setPreview(tpl)} className="card text-left transition hover:shadow-lift">
                  <div className="flex items-start justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600"><IconFile width={20} height={20} /></span>
                    {tpl.category && <span className="badge bg-slate-100 text-slate-500">{tpl.category}</span>}
                  </div>
                  <h3 className="mt-3 font-semibold text-brand-900">{tpl.title}</h3>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {(tpl.variables || []).length === 0 && <span className="text-xs text-slate-400">{t("admin.templates.noVars")}</span>}
                    {tpl.variables.map((v: any) => (
                      <span key={v.key} className={`badge ${v.filled_by === "client" ? "bg-amber-50 text-amber-700" : "bg-brand/10 text-brand"}`}>{v.key}</span>
                    ))}
                  </div>
                  <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-brand">{t("admin.templates.open")}</span>
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {subtab === "contracts" && (
        <>
          <h3 className="mb-3 text-sm font-semibold text-slate-700">{t("admin.contracts.partnerHeading")}</h3>
          <ContractsTable contracts={pContracts} flash={flash} />
        </>
      )}

      {preview && (
        <Modal title={preview.title} onClose={() => setPreview(null)} wide>
          <div className="mb-3 flex flex-wrap gap-1.5">
            {preview.category && <span className="badge bg-slate-100 text-slate-500">{preview.category}</span>}
            {(preview.variables || []).map((v: any) => (
              <span key={v.key} className={`badge ${v.filled_by === "client" ? "bg-amber-50 text-amber-700" : "bg-brand/10 text-brand"}`}>
                {v.key} · {v.filled_by === "client" ? t("admin.role.client") : t("admin.role.owner")}
              </span>
            ))}
          </div>
          {preview.content ? (
            <div
              className="max-h-[55vh] overflow-y-auto rounded-xl border border-slate-200 bg-white px-6 py-5 text-[15px] leading-relaxed [&_h1]:mb-2 [&_h1]:text-center [&_h1]:text-xl [&_h1]:font-bold [&_h2]:mt-3 [&_h2]:text-lg [&_h2]:font-semibold [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:my-2 [&_ul]:list-disc [&_ul]:pl-6"
              dangerouslySetInnerHTML={{ __html: highlightVars(preview.content) }}
            />
          ) : (
            <p className="text-sm text-slate-400">{t("admin.preview.docxNoPreview")}</p>
          )}
          <div className="mt-4 flex justify-between">
            <button onClick={() => { setEditTemplate(preview); setBuilding(true); setPreview(null); }} className="btn-accent"><IconEdit width={15} height={15} /> {t("admin.form.edit")}</button>
            <button onClick={() => setPreview(null)} className="btn-outline">{t("admin.form.close")}</button>
          </div>
        </Modal>
      )}

      {editOpen && (
        <Modal title={t("admin.editPartner.title")} onClose={() => setEditOpen(false)}>
          <form onSubmit={saveEdit} className="space-y-3">
            <Field label={t("admin.form.partnerName")}><input className="input" value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} required /></Field>
            <Field label={t("admin.form.ownerFio")}><input className="input" value={editForm.owner_full_name} onChange={(e) => setEditForm({ ...editForm, owner_full_name: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("admin.form.ownerEmail")}><input className="input" type="email" value={editForm.owner_email} onChange={(e) => setEditForm({ ...editForm, owner_email: e.target.value })} /></Field>
              <Field label={t("admin.form.phone")}><input className="input" value={editForm.owner_phone} onChange={(e) => setEditForm({ ...editForm, owner_phone: e.target.value })} /></Field>
            </div>
            <Field label={t("admin.form.position")}><input className="input" value={editForm.owner_position} onChange={(e) => setEditForm({ ...editForm, owner_position: e.target.value })} placeholder={t("admin.form.positionPlaceholder")} /></Field>
            <Field label={t("admin.form.newPassword")}><input className="input" value={editForm.owner_password} onChange={(e) => setEditForm({ ...editForm, owner_password: e.target.value })} placeholder="••••••" /></Field>
            {err && <p className="text-sm text-red-600">{err}</p>}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditOpen(false)} className="btn-outline">{t("admin.form.cancel")}</button>
              <button className="btn-primary">{t("admin.form.save")}</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

/** Highlights {{key}} placeholders in the preview */
function highlightVars(html: string): string {
  return html.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, '<span class="cf-var">$1</span>');
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><label className="label">{label}</label>{children}</div>;
}

function DetailRow({ label, value, onCopy, mono }: any) {
  const { t } = useI18n();
  return (
    <div className="flex items-center gap-2">
      <span className="w-24 shrink-0 text-sm text-slate-500">{label}</span>
      <span className={`flex-1 text-sm font-medium text-brand-900 ${mono ? "font-mono" : ""}`}>{value}</span>
      {onCopy && (
        <button onClick={onCopy} title={t("admin.detail.copy")} className="btn-ghost px-2 py-1"><IconCopy width={14} height={14} /></button>
      )}
    </div>
  );
}

function Modal({ title, children, onClose, wide }: { title: string; children: React.ReactNode; onClose: () => void; wide?: boolean }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand-900/40 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className={`w-full ${wide ? "max-w-2xl" : "max-w-lg"} rounded-2xl bg-white p-6 shadow-lift`} onClick={(e) => e.stopPropagation()}>
        <h2 className="mb-4 text-lg font-bold text-brand-900">{title}</h2>
        {children}
      </div>
    </div>
  );
}
