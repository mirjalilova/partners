"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import DashboardShell, { EmptyState, PageHeader, StatCard } from "@/components/DashboardShell";
import StatusBadge from "@/components/StatusBadge";
import TemplateBuilder from "@/components/TemplateBuilder";
import {
  IconBuilding,
  IconCheckCircle,
  IconCopy,
  IconEye,
  IconFile,
  IconPlus,
  IconShield,
  IconTag,
  IconTrash,
  IconUsers,
} from "@/components/icons";
import { ADMIN_NAV } from "@/components/navConfig";
import { api, logout } from "@/lib/api";
import { copyText } from "@/lib/clipboard";

const NAV = ADMIN_NAV;

export default function AdminDashboard() {
  const router = useRouter();
  const [active, setActive] = useState(() =>
    typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("tab") || "overview" : "overview"
  );
  const [businesses, setBusinesses] = useState<any[]>([]);
  const [contracts, setContracts] = useState<any[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [toast, setToast] = useState("");

  async function load() {
    try {
      setBusinesses(await api("/admin/businesses"));
      setContracts(await api("/admin/contracts"));
      setTemplates(await api("/templates"));
      setCategories(await api("/categories"));
    } catch (e: any) {
      if (String(e.message).includes("401") || String(e.message).includes("Avtorizatsiya")) router.push("/admin/login");
    }
  }
  useEffect(() => {
    load();
  }, []);

  function flash(m: string) {
    setToast(m);
    setTimeout(() => setToast(""), 4000);
  }

  const completed = contracts.filter((c) => c.status === "completed").length;

  return (
    <DashboardShell role="admin" userLabel="admin@contract.flow" nav={NAV} active={active} onNav={setActive} onLogout={logout}>
      {toast && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700">
          <IconCheckCircle width={16} height={16} /> {toast}
        </div>
      )}

      {active === "overview" && (
        <>
          <PageHeader title="Boshqaruv paneli" subtitle="Tizimning umumiy holati va so'nggi faollik." />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Bizneslar" value={businesses.length} Icon={IconBuilding} tone="brand" onClick={() => setActive("businesses")} />
            <StatCard label="Shablonlar" value={templates.length} Icon={IconFile} tone="violet" onClick={() => setActive("templates")} />
            <StatCard label="Jami shartnomalar" value={contracts.length} Icon={IconUsers} tone="amber" onClick={() => setActive("contracts")} />
            <StatCard label="Yakunlangan" value={completed} Icon={IconCheckCircle} tone="emerald" onClick={() => setActive("contracts")} />
          </div>
          <div className="mt-6">
            <h2 className="mb-3 text-sm font-semibold text-slate-700">So'nggi shartnomalar</h2>
            <ContractsTable contracts={contracts.slice(0, 5)} />
          </div>
        </>
      )}

      {active === "businesses" && (
        <BusinessesSection businesses={businesses} onCreated={() => { load(); flash("Biznes profili yaratildi."); }} flash={flash} />
      )}

      {active === "categories" && (
        <CategoriesSection categories={categories} onChange={load} flash={flash} />
      )}

      {active === "templates" && (
        <TemplatesSection businesses={businesses} templates={templates} categories={categories} onUploaded={() => { load(); }} flash={flash} />
      )}

      {active === "contracts" && (
        <>
          <PageHeader title="Barcha shartnomalar" subtitle="Real vaqt rejimida monitoring." />
          <ContractsTable contracts={contracts} />
        </>
      )}
    </DashboardShell>
  );
}

function ContractsTable({ contracts }: { contracts: any[] }) {
  if (contracts.length === 0)
    return <EmptyState Icon={IconUsers} title="Shartnomalar yo'q" subtitle="Business Owner shartnoma yaratganda shu yerda ko'rinadi." />;
  return (
    <div className="panel overflow-hidden">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
            <th className="px-5 py-3">Contract ID</th>
            <th className="px-5 py-3">Mijoz</th>
            <th className="px-5 py-3">Telefon</th>
            <th className="px-5 py-3">Holat</th>
            <th className="px-5 py-3"></th>
          </tr>
        </thead>
        <tbody>
          {contracts.map((c) => (
            <tr key={c.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/60">
              <td className="px-5 py-3.5 font-mono text-sm font-medium text-brand-900">{c.public_id || `#${c.id}`}</td>
              <td className="px-5 py-3.5 font-medium text-slate-800">{c.client_name || "—"}</td>
              <td className="px-5 py-3.5 text-slate-500">{c.client_phone || "—"}</td>
              <td className="px-5 py-3.5"><StatusBadge status={c.status} /></td>
              <td className="px-5 py-3.5">
                {c.public_id && (
                  <div className="flex items-center justify-end gap-3">
                    <a href={`/verify/${c.public_id}`} target="_blank" className="text-xs font-medium text-brand hover:underline">Verify</a>
                    <a href={`/verify/${c.public_id}/audit`} target="_blank" className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-brand hover:underline">
                      <IconShield width={13} height={13} /> Audit log
                    </a>
                  </div>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function BusinessesSection({ businesses, onCreated, flash }: any) {
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState<any | null>(null);
  const [biz, setBiz] = useState({ name: "", owner_full_name: "", owner_email: "", owner_password: "", owner_phone: "" });
  const [err, setErr] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    try {
      await api("/admin/businesses", { method: "POST", body: biz });
      setBiz({ name: "", owner_full_name: "", owner_email: "", owner_password: "", owner_phone: "" });
      setOpen(false);
      onCreated();
    } catch (e: any) {
      setErr(e.message);
    }
  }

  async function openDetail(id: number) {
    try {
      setDetail(await api(`/admin/businesses/${id}`));
    } catch (e: any) {
      flash(e.message);
    }
  }

  return (
    <>
      <PageHeader
        title="Bizneslar"
        subtitle="Har bir biznes uchun profil va Business Owner hisobini yarating."
        action={<button onClick={() => setOpen(true)} className="btn-primary"><IconPlus width={16} height={16} /> Yangi biznes</button>}
      />
      {businesses.length === 0 ? (
        <EmptyState Icon={IconBuilding} title="Hali biznes yo'q" subtitle="Birinchi biznes profilini yarating." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {businesses.map((b: any) => (
            <button key={b.id} onClick={() => openDetail(b.id)} className="card text-left transition hover:shadow-lift">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand/10 text-brand"><IconBuilding width={20} height={20} /></span>
              <h3 className="mt-3 font-semibold text-brand-900">{b.name}</h3>
              <p className="mt-1 text-xs text-slate-400">ID #{b.id} · Owner #{b.owner_user_id}</p>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-brand">Batafsil →</span>
            </button>
          ))}
        </div>
      )}

      {detail && <BusinessDetailModal detail={detail} onClose={() => setDetail(null)} flash={flash} />}

      {open && (
        <Modal title="Yangi biznes profili" onClose={() => setOpen(false)}>
          <form onSubmit={submit} className="space-y-3">
            <Field label="Biznes nomi"><input className="input" value={biz.name} onChange={(e) => setBiz({ ...biz, name: e.target.value })} required /></Field>
            <Field label="Egasi F.I.O."><input className="input" value={biz.owner_full_name} onChange={(e) => setBiz({ ...biz, owner_full_name: e.target.value })} required /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Egasi email"><input className="input" type="email" value={biz.owner_email} onChange={(e) => setBiz({ ...biz, owner_email: e.target.value })} required /></Field>
              <Field label="Telefon"><input className="input" value={biz.owner_phone} onChange={(e) => setBiz({ ...biz, owner_phone: e.target.value })} /></Field>
            </div>
            <Field label="Egasi paroli"><input className="input" value={biz.owner_password} onChange={(e) => setBiz({ ...biz, owner_password: e.target.value })} required /></Field>
            {err && <p className="text-sm text-red-600">{err}</p>}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setOpen(false)} className="btn-outline">Bekor</button>
              <button className="btn-primary">Yaratish</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

const CAT_COLORS = ["#1e2e49", "#c9a227", "#2c7a7b", "#9f1239", "#6d28d9", "#b45309"];

function CategoriesSection({ categories, onChange, flash }: any) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [color, setColor] = useState(CAT_COLORS[0]);
  const [err, setErr] = useState("");

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    try {
      await api("/categories", { method: "POST", body: { name, color } });
      setName("");
      setColor(CAT_COLORS[0]);
      setOpen(false);
      onChange();
      flash("Kategoriya yaratildi.");
    } catch (e: any) {
      setErr(e.message);
    }
  }
  async function remove(id: number) {
    try {
      await api(`/categories/${id}`, { method: "DELETE" });
      onChange();
      flash("Kategoriya o'chirildi.");
    } catch (e: any) {
      flash(e.message);
    }
  }

  return (
    <>
      <PageHeader
        title="Kategoriyalar"
        subtitle="Shartnoma turlari — bir marta yarating, barcha shablonlarga ishlating."
        action={<button onClick={() => { setErr(""); setOpen(true); }} className="btn-primary"><IconPlus width={16} height={16} /> Yangi kategoriya</button>}
      />

      {categories.length === 0 ? (
        <EmptyState Icon={IconTag} title="Kategoriya yo'q" subtitle="«Yangi kategoriya» bosib birinchisini yarating." />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((c: any) => (
            <div key={c.id} className="card flex items-center justify-between py-4">
              <span className="flex items-center gap-3 font-medium text-brand-900">
                <span className="h-3 w-3 rounded-full" style={{ background: c.color || "#94a3b8" }} />
                {c.name}
              </span>
              <button onClick={() => remove(c.id)} className="btn-ghost px-2 py-1 text-red-500 hover:bg-red-50">
                <IconTrash width={16} height={16} />
              </button>
            </div>
          ))}
        </div>
      )}

      {open && (
        <Modal title="Yangi kategoriya" onClose={() => setOpen(false)}>
          <form onSubmit={create} className="space-y-4">
            <Field label="Nomi"><input className="input" placeholder="Masalan: Ijara shartnomasi" value={name} onChange={(e) => setName(e.target.value)} required autoFocus /></Field>
            <div>
              <label className="label">Rang</label>
              <div className="flex flex-wrap gap-2">
                {CAT_COLORS.map((c) => (
                  <button key={c} type="button" onClick={() => setColor(c)} style={{ background: c }}
                    className={`h-8 w-8 rounded-full ring-2 ring-offset-2 transition ${color === c ? "ring-brand" : "ring-transparent"}`} />
                ))}
              </div>
            </div>
            {err && <p className="text-sm text-red-600">{err}</p>}
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setOpen(false)} className="btn-outline">Bekor</button>
              <button className="btn-primary"><IconPlus width={16} height={16} /> Qo'shish</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

function TemplatesSection({ businesses, templates, categories, onUploaded, flash }: any) {
  const [building, setBuilding] = useState(false);
  const [preview, setPreview] = useState<any | null>(null);

  if (building) {
    return (
      <>
        <PageHeader
          title="Shablon konstruktori"
          subtitle="Matnni yozing va o'ng tomondan o'zgaruvchilarni bosib qo'shing — Word kabi."
        />
        <TemplateBuilder
          businesses={businesses}
          categories={categories}
          flash={flash}
          onCancel={() => setBuilding(false)}
          onSaved={() => { setBuilding(false); onUploaded(); }}
        />
      </>
    );
  }

  const canBuild = businesses.length > 0;
  return (
    <>
      <PageHeader
        title="Shablonlar"
        subtitle="Shartnoma shablonlarini platformaning o'zida qo'lda yarating."
        action={
          <button onClick={() => canBuild && setBuilding(true)} disabled={!canBuild} className="btn-primary">
            <IconPlus width={16} height={16} /> Yangi shablon
          </button>
        }
      />
      {!canBuild && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-700">
          Avval «Bizneslar» bo'limidan kamida bitta biznes profili yarating.
        </div>
      )}
      {templates.length === 0 ? (
        <EmptyState Icon={IconFile} title="Shablonlar yo'q" subtitle="«Yangi shablon» bosib birinchi shablonni yarating." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {templates.map((t: any) => (
            <button key={t.id} onClick={() => setPreview(t)} className="card text-left transition hover:shadow-lift">
              <div className="flex items-start justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600"><IconFile width={20} height={20} /></span>
                {t.category && <span className="badge bg-slate-100 text-slate-500">{t.category}</span>}
              </div>
              <h3 className="mt-3 font-semibold text-brand-900">{t.title}</h3>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {(t.variables || []).length === 0 && <span className="text-xs text-slate-400">O'zgaruvchi yo'q</span>}
                {t.variables.map((v: any) => (
                  <span key={v.key} className={`badge ${v.filled_by === "client" ? "bg-amber-50 text-amber-700" : "bg-brand/10 text-brand"}`}>
                    {v.key}
                  </span>
                ))}
              </div>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-brand">Ochib ko'rish →</span>
            </button>
          ))}
        </div>
      )}

      {preview && (
        <Modal title={preview.title} onClose={() => setPreview(null)} wide>
          <div className="mb-3 flex flex-wrap gap-1.5">
            {preview.category && <span className="badge bg-slate-100 text-slate-500">{preview.category}</span>}
            {(preview.variables || []).map((v: any) => (
              <span key={v.key} className={`badge ${v.filled_by === "client" ? "bg-amber-50 text-amber-700" : "bg-brand/10 text-brand"}`}>
                {v.key} · {v.filled_by === "client" ? "mijoz" : "egasi"}
              </span>
            ))}
          </div>
          {preview.content ? (
            <div
              className="max-h-[55vh] overflow-y-auto rounded-xl border border-slate-200 bg-white px-6 py-5 text-[15px] leading-relaxed [&_h1]:mb-2 [&_h1]:text-center [&_h1]:text-xl [&_h1]:font-bold [&_h2]:mt-3 [&_h2]:text-lg [&_h2]:font-semibold [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:my-2 [&_ul]:list-disc [&_ul]:pl-6"
              dangerouslySetInnerHTML={{ __html: highlightVars(preview.content) }}
            />
          ) : (
            <p className="text-sm text-slate-400">Bu shablon .docx fayldan yuklangan — matn preview mavjud emas.</p>
          )}
          <p className="mt-3 text-xs text-slate-400">
            <span className="rounded bg-accent-soft px-1.5 py-0.5 font-semibold text-brand-800">{"{{...}}"}</span> belgilangan joylar shartnoma yaratilganda to'ldiriladi.
          </p>
          <div className="mt-4 flex justify-end">
            <button onClick={() => setPreview(null)} className="btn-primary">Yopish</button>
          </div>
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

function BusinessDetailModal({ detail, onClose, flash }: any) {
  const [showPass, setShowPass] = useState(false);
  const pass = detail.owner_password;

  function copy(text: string, what: string) {
    copyText(text).then((ok) => flash(ok ? `${what} nusxalandi.` : "Nusxalab bo'lmadi"));
  }

  return (
    <Modal title={detail.name} onClose={onClose} wide>
      <div className="mb-4 flex gap-3">
        <span className="badge bg-brand/10 text-brand">ID #{detail.id}</span>
        <span className="badge bg-violet-50 text-violet-700">{detail.templates_count} shablon</span>
        <span className="badge bg-amber-50 text-amber-700">{detail.contracts_count} shartnoma</span>
      </div>

      <p className="kicker mb-2">Business Owner hisobi</p>
      <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
        <DetailRow label="F.I.O." value={detail.owner_full_name} onCopy={() => copy(detail.owner_full_name, "Ism")} />
        <DetailRow label="Email" value={detail.owner_email} onCopy={() => copy(detail.owner_email, "Email")} mono />
        <DetailRow label="Telefon" value={detail.owner_phone || "—"} onCopy={detail.owner_phone ? () => copy(detail.owner_phone, "Telefon") : undefined} />
        <DetailRow label="Lavozim" value={detail.owner_position || "—"} />
        {/* Password — only visible for new (encrypted) accounts */}
        {pass && (
          <div className="flex items-center gap-2">
            <span className="w-24 shrink-0 text-sm text-slate-500">Parol</span>
            <code className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-sm text-brand-900">
              {showPass ? pass : "•".repeat(Math.max(8, String(pass).length))}
            </code>
            <button onClick={() => setShowPass((s) => !s)} title={showPass ? "Yashirish" : "Ko'rsatish"} className="btn-outline px-2.5 py-1.5">
              <IconEye width={15} height={15} />
            </button>
            <button onClick={() => copy(pass, "Parol")} title="Nusxalash" className="btn-outline px-2.5 py-1.5">
              <IconCopy width={15} height={15} />
            </button>
          </div>
        )}
      </div>
      <p className="mt-3 text-xs text-slate-400">Bu ma'lumotlarni Business Owner'ga bering — u shu email/parol bilan «/app» ga kiradi.</p>

      <div className="mt-4 flex justify-end">
        <button onClick={onClose} className="btn-primary">Yopish</button>
      </div>
    </Modal>
  );
}

function DetailRow({ label, value, onCopy, mono }: any) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-24 shrink-0 text-sm text-slate-500">{label}</span>
      <span className={`flex-1 text-sm font-medium text-brand-900 ${mono ? "font-mono" : ""}`}>{value}</span>
      {onCopy && (
        <button onClick={onCopy} title="Nusxalash" className="btn-ghost px-2 py-1"><IconCopy width={14} height={14} /></button>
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
