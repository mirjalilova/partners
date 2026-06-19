"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import DashboardShell, { EmptyState, PageHeader, StatCard } from "@/components/DashboardShell";
import SignaturePad from "@/components/SignaturePad";
import StatusBadge from "@/components/StatusBadge";
import {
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
  IconUsers,
  IconXCircle,
} from "@/components/icons";
import { OWNER_NAV } from "@/components/navConfig";
import { API_URL, api, logout } from "@/lib/api";
import { copyText } from "@/lib/clipboard";

const NAV = OWNER_NAV;

export default function OwnerDashboard() {
  const router = useRouter();
  const [active, setActive] = useState(() =>
    typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("tab") || "contracts" : "contracts"
  );
  const [me, setMe] = useState<any>(null);
  const [templates, setTemplates] = useState<any[]>([]);
  const [contracts, setContracts] = useState<any[]>([]);
  const [toast, setToast] = useState("");

  async function load() {
    try {
      setMe(await api("/auth/me"));
      setTemplates(await api("/templates"));
      setContracts(await api("/contracts"));
    } catch (e: any) {
      if (String(e.message).includes("401") || String(e.message).includes("Avtorizatsiya")) router.push("/app/login");
    }
  }
  useEffect(() => {
    load();
  }, []);

  function flash(m: string) {
    setToast(m);
    setTimeout(() => setToast(""), 5000);
  }

  const pending = contracts.filter((c) => c.status === "client_signed").length;
  const done = contracts.filter((c) => c.status === "completed").length;

  return (
    <DashboardShell role="owner" userLabel={me?.full_name || me?.email || "Owner"} nav={NAV} active={active} onNav={setActive} onLogout={logout}>
      {toast && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700">
          <IconCheckCircle width={16} height={16} /> {toast}
        </div>
      )}

      {active === "contracts" && (
        <>
          <PageHeader
            title="Shartnomalarim"
            subtitle="Mijoz imzolagach, tasdiqlang — imzo va muhringiz qo'yiladi."
            action={<button onClick={() => setActive("create")} className="btn-primary"><IconPlus width={16} height={16} /> Yangi</button>}
          />
          <div className="mb-6 grid gap-4 sm:grid-cols-3">
            <StatCard label="Jami" value={contracts.length} Icon={IconUsers} tone="brand" />
            <StatCard label="Tasdiq kutilmoqda" value={pending} Icon={IconClock} tone="amber" />
            <StatCard label="Yakunlangan" value={done} Icon={IconCheckCircle} tone="emerald" />
          </div>
          <ContractsList contracts={contracts} onChange={load} flash={flash} />
        </>
      )}

      {active === "create" && (
        <CreateSection templates={templates} onCreated={load} flash={flash} goList={() => setActive("contracts")} />
      )}

      {active === "signature" && <SignatureSection flash={flash} />}
    </DashboardShell>
  );
}

function ContractsList({ contracts, onChange, flash }: any) {
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  async function confirm(id: number) {
    setBusy(true);
    try {
      await api(`/contracts/${id}/confirm`, { method: "POST", body: { code: code || "000000" } });
      setConfirmId(null);
      setCode("");
      onChange();
      flash("Shartnoma tasdiqlandi — PDF, QR va hash yaratildi.");
    } catch (e: any) {
      flash(e.message);
    } finally {
      setBusy(false);
    }
  }

  function copyLink(token: string) {
    const url = `${window.location.origin}/sign/${token}`;
    copyText(url).then((ok) => flash(ok ? "Havola nusxalandi." : "Nusxalab bo'lmadi — havolani qo'lda belgilang"));
  }

  async function revoke(id: number) {
    if (!window.confirm("Shartnomani bekor qilasizmi? Bu qaytarilmaydi.")) return;
    try {
      await api(`/contracts/${id}/revoke`, { method: "POST" });
      onChange();
      flash("Shartnoma bekor qilindi.");
    } catch (e: any) {
      flash(e.message);
    }
  }

  if (contracts.length === 0)
    return <EmptyState Icon={IconUsers} title="Hali shartnoma yo'q" subtitle="«Yangi shartnoma» orqali birinchi havolani yarating." />;

  return (
    <div className="space-y-3">
      {contracts.map((c: any) => (
        <div key={c.id} className="panel p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-500"><IconFile width={20} height={20} /></span>
              <div>
                <div className="font-semibold text-brand-900">#{c.id} · {c.client_name || "Mijoz"}</div>
                <div className="text-xs text-slate-400">{c.client_phone || "telefon yo'q"}</div>
              </div>
            </div>
            <StatusBadge status={c.status} />
          </div>

          {(c.status === "sent" || c.status === "viewed") && (
            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <p className="mb-2 text-xs text-slate-500">Mijoz havolasi — mijozga yuboring (yoki o'zingiz ochib imzolang):</p>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => copyLink(c.link_token)} className="btn-outline px-3 py-1.5 text-xs">
                  <IconCopy width={14} height={14} /> Havolani nusxalash
                </button>
                <a href={`/sign/${c.link_token}`} target="_blank" className="btn-outline px-3 py-1.5 text-xs">
                  <IconLink width={14} height={14} /> Ochish
                </a>
              </div>
            </div>
          )}

          {c.status === "client_signed" && (
            <div className="mt-4 rounded-xl bg-violet-50/60 p-3">
              {confirmId === c.id ? (
                <div className="flex flex-wrap items-center gap-2">
                  <input className="input max-w-[220px]" placeholder="Tasdiqlash kodi (demo: 000000)" value={code} onChange={(e) => setCode(e.target.value)} />
                  <button onClick={() => confirm(c.id)} className="btn-primary" disabled={busy}>{busy ? "..." : "Tasdiqlash"}</button>
                  <button onClick={() => setConfirmId(null)} className="btn-ghost">Bekor</button>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm text-violet-700">Mijoz imzoladi — tekshirib tasdiqlang.</p>
                  <button onClick={() => setConfirmId(c.id)} className="btn-accent"><IconCheckCircle width={16} height={16} /> Tasdiqlash</button>
                </div>
              )}
            </div>
          )}

          {c.status === "completed" && (
            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-slate-500">
                  <span className="font-mono font-semibold text-brand-900">{c.public_id}</span>
                  {c.verification_code && <> · Kod: <b>{c.verification_code}</b></>}
                </div>
                <span className="badge bg-emerald-50 text-emerald-700"><IconQr width={12} height={12} /> QR tayyor</span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <a href={`${API_URL}/verify/${c.public_id}/pdf`} target="_blank" className="btn-outline px-3 py-1.5 text-xs">
                  <IconDownload width={14} height={14} /> PDF
                </a>
                <a href={`/verify/${c.public_id}`} target="_blank" className="btn-outline px-3 py-1.5 text-xs">
                  <IconQr width={14} height={14} /> Verifikatsiya
                </a>
                <button onClick={() => revoke(c.id)} className="btn-ghost px-3 py-1.5 text-xs text-red-500 hover:bg-red-50">
                  <IconXCircle width={14} height={14} /> Bekor qilish
                </button>
              </div>
            </div>
          )}

          {c.status === "revoked" && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-600">
              Bu shartnoma bekor qilingan — verifikatsiyada VERIFICATION FAILED ko'rsatiladi.
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function CreateSection({ templates, onCreated, flash, goList }: any) {
  const [selected, setSelected] = useState<any | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [client, setClient] = useState({ client_name: "", client_phone: "" });
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const ownerVars = selected ? selected.variables.filter((v: any) => v.filled_by === "owner") : [];

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api("/contracts", { method: "POST", body: { template_id: selected.id, variable_values: values, ...client } });
      setLink(res.client_url);
      onCreated();
    } catch (e: any) {
      flash(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (link) {
    return (
      <>
        <PageHeader title="Havola tayyor" subtitle="Ushbu havolani mijozga Telegram/WhatsApp orqali yuboring." />
        <div className="card max-w-xl">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600"><IconLink width={22} height={22} /></span>
          <p className="mt-4 text-sm text-slate-500">Mijoz havolasi:</p>
          <div className="mt-2 flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2">
            <code className="flex-1 break-all text-sm text-brand-900">{link}</code>
            <button onClick={() => copyText(link).then((ok) => flash(ok ? "Havola nusxalandi." : "Nusxalab bo'lmadi — qo'lda belgilang"))} className="btn-outline shrink-0 px-3 py-1.5"><IconCopy width={15} height={15} /> Nusxa</button>
          </div>
          <div className="mt-5 flex gap-2">
            <button onClick={() => { setLink(""); setSelected(null); setValues({}); setClient({ client_name: "", client_phone: "" }); }} className="btn-outline">Yana yaratish</button>
            <button onClick={goList} className="btn-primary">Shartnomalarga o'tish</button>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Yangi shartnoma" subtitle="Shablon tanlang, shartlarni kiriting — mijoz uchun havola yaratiladi." />
      {templates.length === 0 ? (
        <EmptyState Icon={IconFile} title="Shablon yo'q" subtitle="Admin sizning biznesingiz uchun shablon qo'shishi kerak." />
      ) : (
        <div className="card max-w-xl">
          <label className="label">Shablon</label>
          <select
            className="input"
            value={selected?.id || ""}
            onChange={(e) => { const t = templates.find((x: any) => x.id === Number(e.target.value)); setSelected(t || null); setValues({}); }}
          >
            <option value="">Tanlang</option>
            {templates.map((t: any) => <option key={t.id} value={t.id}>{t.title}</option>)}
          </select>

          {selected && (
            <form onSubmit={submit} className="mt-5 space-y-3">
              {ownerVars.length > 0 && <p className="kicker">Siz to'ldiradigan maydonlar</p>}
              {ownerVars.map((v: any) => (
                <div key={v.key}>
                  <label className="label">{v.label}</label>
                  <input
                    type={v.type === "date" ? "date" : v.type === "number" ? "number" : "text"}
                    className="input"
                    value={values[v.key] || ""}
                    onChange={(e) => setValues({ ...values, [v.key]: e.target.value })}
                  />
                </div>
              ))}
              {ownerVars.length === 0 && <p className="text-sm text-slate-400">Bu shablonda siz to'ldiradigan maydon yo'q.</p>}
              <div className="divider my-2" />
              <p className="kicker">Mijoz (ixtiyoriy)</p>
              <div className="grid grid-cols-2 gap-3">
                <input className="input" placeholder="Mijoz ismi" value={client.client_name} onChange={(e) => setClient({ ...client, client_name: e.target.value })} />
                <input className="input" placeholder="Telefon" value={client.client_phone} onChange={(e) => setClient({ ...client, client_phone: e.target.value })} />
              </div>
              <button className="btn-primary mt-2 w-full py-3" disabled={busy}>{busy ? "Yaratilmoqda..." : <><IconLink width={16} height={16} /> Havola yaratish</>}</button>
            </form>
          )}
        </div>
      )}
    </>
  );
}

function SignatureSection({ flash }: any) {
  const [current, setCurrent] = useState<{ signature_image: string | null; seal_image: string | null }>({ signature_image: null, seal_image: null });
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
      flash("Imzo saqlandi.");
    } catch (e: any) { flash(e.message); }
  }

  function onSealFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        await api("/contracts/seal/me", { method: "PUT", body: { seal_image: reader.result } });
        await reload();
        flash("Muhr saqlandi.");
      } catch (e: any) { flash(e.message); }
    };
    reader.readAsDataURL(file);
  }

  return (
    <>
      <PageHeader title="Imzo va muhr" subtitle="Mijoz imzolagandan keyin shartnomani tasdiqlasangiz, shu imzo va muhr qo'yiladi." />
      <div className="grid gap-5 md:grid-cols-2">
        {/* Signature */}
        <div className="card">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-700">
            <IconSignature width={18} height={18} className="text-brand" /> Imzo
            {current.signature_image && !redraw && <span className="badge ml-auto bg-emerald-50 text-emerald-700"><IconCheckCircle width={13} height={13} /> Saqlangan</span>}
          </div>

          {current.signature_image && !redraw ? (
            <div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={current.signature_image} alt="Saqlangan imzo" className="h-44 w-full rounded-xl border border-slate-200 bg-white object-contain p-2" />
              <button onClick={() => setRedraw(true)} className="btn-outline mt-3 w-full">Qayta chizish</button>
            </div>
          ) : (
            <>
              <SignaturePad onChange={saveSignature} />
              {redraw && current.signature_image && (
                <button onClick={() => setRedraw(false)} className="btn-ghost mt-1 px-2 py-1 text-xs">Bekor — eskisini saqlash</button>
              )}
              <p className="hint mt-2">Kompyuterda sichqoncha, telefonda barmoq bilan chizing. Chizilgach avtomatik saqlanadi.</p>
            </>
          )}
        </div>

        {/* Stamp */}
        <div className="card">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-700">
            <IconStamp width={18} height={18} className="text-brand" /> Muhr (shtamp)
            {current.seal_image && <span className="badge ml-auto bg-emerald-50 text-emerald-700"><IconCheckCircle width={13} height={13} /> Saqlangan</span>}
          </div>

          {current.seal_image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={current.seal_image} alt="Muhr" className="mx-auto h-44 rounded-xl border border-slate-200 bg-white object-contain p-2" />
          ) : (
            <div className="flex h-44 items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 text-sm text-slate-400">
              Muhr yuklanmagan
            </div>
          )}
          <label className="btn-outline mt-3 w-full cursor-pointer">
            <IconStamp width={16} height={16} /> {current.seal_image ? "Muhrni almashtirish" : "Muhr rasmini yuklash"}
            <input type="file" accept="image/png,image/jpeg" className="hidden" onChange={onSealFile} />
          </label>
          <p className="hint mt-2">PNG (shaffof fon tavsiya etiladi) yoki JPG.</p>
        </div>
      </div>
    </>
  );
}
