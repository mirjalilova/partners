"use client";
import { useMemo, useRef, useState } from "react";

import RichEditor, { RichEditorHandle } from "@/components/RichEditor";
import { IconFile, IconPlus, IconUsers } from "@/components/icons";
import { api } from "@/lib/api";

type Field = { key: string; label: string; type: "text" | "number" | "date"; filled_by: "owner" | "client" };

const OWNER_FIELDS: Field[] = [
  { key: "owner_name", label: "Tashkilot / Usta nomi", type: "text", filled_by: "owner" },
  { key: "service_type", label: "Xizmat turi", type: "text", filled_by: "owner" },
  { key: "service_price", label: "Summa", type: "number", filled_by: "owner" },
  { key: "prepayment", label: "Oldindan to'lov", type: "number", filled_by: "owner" },
  { key: "deadline", label: "Muddat / Deadline", type: "date", filled_by: "owner" },
  { key: "penalty", label: "Penya", type: "text", filled_by: "owner" },
  { key: "work_address", label: "Ish manzili", type: "text", filled_by: "owner" },
  { key: "sana", label: "Sana", type: "date", filled_by: "owner" },
];
const CLIENT_FIELDS: Field[] = [
  { key: "client_name", label: "Mijoz F.I.O.", type: "text", filled_by: "client" },
  { key: "client_passport", label: "Pasport seriya/raqam", type: "text", filled_by: "client" },
  { key: "client_birthdate", label: "Tug'ilgan sana", type: "date", filled_by: "client" },
  { key: "client_phone", label: "Telefon", type: "text", filled_by: "client" },
  { key: "client_address", label: "Manzil", type: "text", filled_by: "client" },
];

const TYPE_BADGE: Record<string, string> = { text: "MATN", number: "RAQAM", date: "SANA" };

export default function TemplateBuilder({ businesses, categories = [], onSaved, onCancel, flash }: any) {
  const editor = useRef<RichEditorHandle>(null);
  const [businessId, setBusinessId] = useState("");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [custom, setCustom] = useState<Field[]>([]);
  const [used, setUsed] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  // custom field form
  const [cf, setCf] = useState<{ label: string; type: Field["type"]; filled_by: Field["filled_by"] }>({ label: "", type: "text", filled_by: "owner" });

  const allFields = useMemo(() => [...OWNER_FIELDS, ...CLIENT_FIELDS, ...custom], [custom]);

  function refreshUsed() {
    setUsed(editor.current?.getUsedKeys() || []);
  }

  function insert(f: Field) {
    editor.current?.insertVariable(f.key, f.label);
    setTimeout(refreshUsed, 0);
  }

  function addCustom(e: React.FormEvent) {
    e.preventDefault();
    if (!cf.label.trim()) return;
    const base = cf.label.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "maydon";
    const prefix = cf.filled_by === "client" ? "client_" : "";
    let key = prefix + base;
    let i = 1;
    while (allFields.some((f) => f.key === key)) key = `${prefix}${base}_${++i}`;
    const field: Field = { key, label: cf.label.trim(), type: cf.type, filled_by: cf.filled_by };
    setCustom((c) => [...c, field]);
    setCf({ label: "", type: "text", filled_by: "owner" });
    insert(field);
  }

  async function save() {
    setErr("");
    const content = editor.current?.getHTML() || "";
    if (!businessId) return setErr("Biznesni tanlang");
    if (!title.trim()) return setErr("Shablon nomini kiriting");
    if (!content.replace(/<[^>]*>/g, "").trim()) return setErr("Shartnoma matnini yozing");

    const usedKeys = editor.current?.getUsedKeys() || [];
    const variables: Field[] = usedKeys.map((k) => {
      const f = allFields.find((x) => x.key === k);
      if (f) return f;
      const filledBy: Field["filled_by"] = k.startsWith("client") ? "client" : "owner";
      return { key: k, label: k, type: "text", filled_by: filledBy };
    });

    setBusy(true);
    try {
      await api("/templates/builder", {
        method: "POST",
        body: { business_id: Number(businessId), title, category, content, variables },
      });
      onSaved();
      flash(`Shablon yaratildi. O'zgaruvchilar: ${variables.map((v) => v.key).join(", ") || "yo'q"}`);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
      {/* Left — editor */}
      <div className="space-y-4">
        <div className="card grid gap-3 sm:grid-cols-3">
          <div className="sm:col-span-1">
            <label className="label">Biznes</label>
            <select className="input" value={businessId} onChange={(e) => setBusinessId(e.target.value)}>
              <option value="">Tanlang</option>
              {businesses.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>
          <div className="sm:col-span-1">
            <label className="label">Shablon nomi</label>
            <input className="input" placeholder="Konsultatsiya shartnomasi" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="sm:col-span-1">
            <label className="label">Kategoriya</label>
            <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">{categories.length ? "Tanlang" : "Avval kategoriya yarating"}</option>
              {categories.map((c: any) => <option key={c.id} value={c.name}>{c.name}</option>)}
            </select>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label className="label mb-0">Shartnoma matni</label>
            <span className="text-xs text-slate-400">O'ng tomondan maydon bosib qo'shing →</span>
          </div>
          <div className="mt-1.5">
            <RichEditor ref={editor} />
          </div>
        </div>

        {err && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600">{err}</div>}

        <div className="flex justify-end gap-2">
          <button onClick={onCancel} className="btn-outline">Bekor</button>
          <button onClick={save} disabled={busy} className="btn-primary">{busy ? "Saqlanmoqda..." : "Shablonni saqlash"}</button>
        </div>
      </div>

      {/* Right — field palette */}
      <aside className="space-y-4">
        <div className="card p-4">
          <p className="kicker mb-2">Maydonni bosib qo'shing</p>

          <FieldGroup title="Biznes egasi to'ldiradi" Icon={IconFile} fields={OWNER_FIELDS} used={used} onInsert={insert} />
          <div className="my-3 divider" />
          <FieldGroup title="Mijoz to'ldiradi" Icon={IconUsers} fields={CLIENT_FIELDS} used={used} onInsert={insert} />

          {custom.length > 0 && (
            <>
              <div className="my-3 divider" />
              <FieldGroup title="Maxsus maydonlar" Icon={IconPlus} fields={custom} used={used} onInsert={insert} />
            </>
          )}
        </div>

        <form onSubmit={addCustom} className="card p-4">
          <p className="kicker mb-2">Yangi maydon yaratish</p>
          <input className="input mb-2" placeholder="Maydon nomi (masalan: Kafil F.I.O.)" value={cf.label} onChange={(e) => setCf({ ...cf, label: e.target.value })} />
          <div className="mb-2 grid grid-cols-2 gap-2">
            <select className="input" value={cf.type} onChange={(e) => setCf({ ...cf, type: e.target.value as any })}>
              <option value="text">Matn</option>
              <option value="number">Raqam</option>
              <option value="date">Sana</option>
            </select>
            <select className="input" value={cf.filled_by} onChange={(e) => setCf({ ...cf, filled_by: e.target.value as any })}>
              <option value="owner">Egasi to'ldiradi</option>
              <option value="client">Mijoz to'ldiradi</option>
            </select>
          </div>
          <button className="btn-outline w-full"><IconPlus width={15} height={15} /> Qo'shish va kiritish</button>
        </form>
      </aside>
    </div>
  );
}

function FieldGroup({ title, Icon, fields, used, onInsert }: any) {
  return (
    <div>
      <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-500">
        <Icon width={13} height={13} /> {title}
      </div>
      <div className="space-y-1">
        {fields.map((f: Field) => {
          const on = used.includes(f.key);
          return (
            <button
              key={f.key}
              type="button"
              onClick={() => onInsert(f)}
              className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-left text-sm transition ${
                on ? "border-accent/50 bg-accent-soft" : "border-slate-200 hover:border-brand hover:bg-slate-50"
              }`}
            >
              <span className="flex items-center gap-2 text-slate-700">
                {f.label}
                {on && <span className="text-[10px] font-bold text-accent">✓ qo'shilgan</span>}
              </span>
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold tracking-wide text-slate-400">{TYPE_BADGE[f.type]}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
