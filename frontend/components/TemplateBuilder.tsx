"use client";
import { useEffect, useMemo, useRef, useState } from "react";

import RichEditor, { OutlineItem, RichEditorHandle } from "@/components/RichEditor";
import { IconFile, IconPlus, IconUpload, IconUsers } from "@/components/icons";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";

type Field = { key: string; label: string; type: "text" | "number" | "date"; filled_by: "owner" | "client"; labelKey?: string };

const OWNER_FIELDS: Field[] = [
  { key: "service_price", label: "Summa", labelKey: "owner.fieldServicePrice", type: "number", filled_by: "owner" },
  { key: "prepayment", label: "Oldindan to'lov", labelKey: "owner.fieldPrepayment", type: "number", filled_by: "owner" },
  { key: "deadline", label: "Muddat / Deadline", labelKey: "owner.fieldDeadline", type: "date", filled_by: "owner" },
  { key: "penalty", label: "Penya", labelKey: "owner.fieldPenalty", type: "text", filled_by: "owner" },
  { key: "sana", label: "Sana", labelKey: "owner.fieldSana", type: "date", filled_by: "owner" },
];
const CLIENT_FIELDS: Field[] = [
  { key: "client_name", label: "Mijoz F.I.O.", labelKey: "owner.fieldClientName", type: "text", filled_by: "client" },
  { key: "client_passport", label: "Pasport seriya/raqam", labelKey: "owner.fieldClientPassport", type: "text", filled_by: "client" },
  { key: "client_birthdate", label: "Tug'ilgan sana", labelKey: "owner.fieldClientBirthdate", type: "date", filled_by: "client" },
  { key: "client_phone", label: "Telefon", labelKey: "owner.fieldClientPhone", type: "text", filled_by: "client" },
  { key: "client_address", label: "Manzil", labelKey: "owner.fieldClientAddress", type: "text", filled_by: "client" },
];

const TYPE_BADGE_KEY: Record<string, string> = { text: "owner.badgeText", number: "owner.badgeNumber", date: "owner.badgeDate" };

export default function TemplateBuilder({ businesses, lockedBusinessId, editTemplate, fullscreen, onSaved, onCancel, flash }: any) {
  const { t } = useI18n();
  const fieldLabel = (f: Field) => (f.labelKey ? t(f.labelKey) : f.label);
  const editor = useRef<RichEditorHandle>(null);
  const [businessId, setBusinessId] = useState(lockedBusinessId ? String(lockedBusinessId) : "");
  const [title, setTitle] = useState(editTemplate?.title || "");
  const [custom, setCustom] = useState<Field[]>(() => {
    if (!editTemplate?.variables) return [];
    const known = new Set([...OWNER_FIELDS, ...CLIENT_FIELDS].map((f) => f.key));
    return editTemplate.variables.filter((v: any) => !known.has(v.key)).map((v: any) => ({ key: v.key, label: v.label || v.key, type: v.type || "text", filled_by: v.filled_by || "owner" }));
  });
  const [used, setUsed] = useState<string[]>([]);
  const [outline, setOutline] = useState<OutlineItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  // Word-like focus mode — hide the side panels and widen the document
  const [focus, setFocus] = useState(false);
  // Template name is asked at save time (keeps the editor area clean)
  const [nameModalOpen, setNameModalOpen] = useState(false);
  const [nameInput, setNameInput] = useState("");

  // custom field form
  const [cf, setCf] = useState<{ label: string; type: Field["type"]; filled_by: Field["filled_by"] }>({ label: "", type: "text", filled_by: "owner" });

  const allFields = useMemo(() => [...OWNER_FIELDS, ...CLIENT_FIELDS, ...custom], [custom]);

  function refreshUsed() {
    setUsed(editor.current?.getUsedKeys() || []);
  }
  function refreshEditor() {
    setUsed(editor.current?.getUsedKeys() || []);
    setOutline(editor.current?.getOutline() || []);
  }

  // Load existing template content into the editor (edit mode)
  useEffect(() => {
    if (editTemplate?.content) {
      const labels: Record<string, string> = {};
      (editTemplate.variables || []).forEach((v: any) => { labels[v.key] = v.label || v.key; });
      editor.current?.loadContent(editTemplate.content, labels);
      setTimeout(refreshEditor, 0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function insert(f: Field) {
    editor.current?.insertVariable(f.key, fieldLabel(f));
    setTimeout(refreshEditor, 0);
  }

  function insertSignClient() {
    editor.current?.insertSignClient();
    setTimeout(refreshEditor, 0);
  }

  function insertSignOwner() {
    editor.current?.insertSignOwner();
    setTimeout(refreshEditor, 0);
  }

  function insertLogo() {
    editor.current?.insertLogoBlock();
    setTimeout(refreshEditor, 0);
  }

  function markOptional() {
    // Optional applies to a whole clause, so the admin must first SELECT the text
    // (e.g. the entire Penya paragraph, including its {{penalty}} field).
    if (!editor.current?.hasSelection()) {
      flash(t("owner.optionalNeedSelection"), "error");
      return;
    }
    const label = window.prompt(t("owner.optionalPrompt"));
    if (!label || !label.trim()) return;
    const key = label.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "band";
    editor.current?.markOptional(key, label.trim());
    setTimeout(refreshEditor, 0);
  }

  async function onImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    try {
      const res = await api("/templates/import", { method: "POST", body: fd, isForm: true });
      editor.current?.setHTML(res.html || "<p></p>");
      setTimeout(refreshEditor, 0);
      flash(t("owner.fileImported"));
    } catch (err: any) {
      flash(t(err.message));
    }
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

  // Validate, then ask for the template name (at save time) if it isn't set yet.
  function save() {
    setErr("");
    const content = editor.current?.getHTML() || "";
    if (!businessId) return setErr(t("owner.errSelectPartner"));
    if (!content.replace(/<[^>]*>/g, "").trim()) return setErr(t("owner.errEnterContractText"));
    if (title.trim()) return persist(title.trim());
    setNameInput("");
    setNameModalOpen(true);
  }

  async function persist(useTitle: string) {
    const content = editor.current?.getHTML() || "";
    const usedKeys = editor.current?.getUsedKeys() || [];
    const variables: Field[] = usedKeys.map((k) => {
      const f = allFields.find((x) => x.key === k);
      if (f) return { key: f.key, label: fieldLabel(f), type: f.type, filled_by: f.filled_by };
      const filledBy: Field["filled_by"] = k.startsWith("client") ? "client" : "owner";
      return { key: k, label: k, type: "text", filled_by: filledBy };
    });

    setBusy(true);
    try {
      if (editTemplate) {
        await api(`/templates/${editTemplate.id}`, { method: "PUT", body: { title: useTitle, content, variables } });
        onSaved();
        flash(t("owner.templateUpdated"));
      } else {
        await api("/templates/builder", { method: "POST", body: { business_id: Number(businessId), title: useTitle, content, variables } });
        onSaved();
        flash(`${t("owner.templateCreatedVars")} ${variables.map((v) => v.key).join(", ") || t("owner.noVars")}`);
      }
    } catch (e: any) {
      setErr(t(e.message));
    } finally {
      setBusy(false);
    }
  }

  function confirmName() {
    const n = nameInput.trim();
    if (!n) return;
    setTitle(n);
    setNameModalOpen(false);
    persist(n);
  }

  const gridCols = focus
    ? "lg:grid-cols-1"
    : fullscreen
    ? "lg:grid-cols-[210px_1fr_340px]"
    : "lg:grid-cols-[1fr_340px]";

  return (
    <div className={`grid gap-5 ${fullscreen ? "h-full min-h-0" : ""} ${gridCols}`}>
      {/* Far left — document outline (sections), only in fullscreen and not in focus mode */}
      {fullscreen && !focus && (
        <aside className="hidden min-h-0 flex-col overflow-y-auto rounded-xl border border-slate-200 bg-white p-3 lg:flex">
          <p className="kicker mb-2">{t("owner.outline")}</p>
          {outline.length === 0 ? (
            <p className="text-xs leading-relaxed text-slate-400">{t("owner.outlineHint")}</p>
          ) : (
            <nav className="space-y-0.5">
              {outline.map((o) => (
                <button
                  key={o.index}
                  onClick={() => editor.current?.scrollToHeading(o.index)}
                  title={o.text}
                  className={`block w-full truncate rounded px-2 py-1 text-left text-xs hover:bg-slate-100 ${o.level === 1 ? "font-semibold text-brand-900" : o.level === 2 ? "pl-3 text-slate-700" : "pl-5 text-slate-500"}`}
                >
                  {o.text || "—"}
                </button>
              ))}
            </nav>
          )}
        </aside>
      )}

      {/* Editor */}
      <div className={`flex flex-col gap-4 ${fullscreen ? "min-h-0" : ""}`}>
        {/* Partner selector (only when not locked); the template name is asked at save time. */}
        {!lockedBusinessId && (
          <div className="card shrink-0">
            <label className="label">{t("owner.partner")}</label>
            <select className="input" value={businessId} onChange={(e) => setBusinessId(e.target.value)}>
              <option value="">{t("owner.select")}</option>
              {businesses.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>
        )}

        <div className={`flex flex-col ${fullscreen ? "min-h-0 flex-1" : ""}`}>
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
            <label className="label mb-0">{t("owner.contractText")}</label>
            <div className="flex items-center gap-2">
              <label className="btn-outline cursor-pointer px-2.5 py-1 text-xs" title=".docx / .pdf">
                <IconUpload width={13} height={13} /> {t("owner.importFile")}
                <input type="file" accept=".docx,.pdf" className="hidden" onChange={onImport} />
              </label>
              <button type="button" onClick={() => setFocus((f) => !f)} className="btn-outline px-2.5 py-1 text-xs" title={focus ? t("owner.exitFocus") : t("owner.focusMode")}>
                <span className="text-sm leading-none">⛶</span> {focus ? t("owner.exitFocus") : t("owner.focusMode")}
              </button>
              {!focus && <span className="hidden text-xs text-slate-400 sm:inline">{t("owner.insertFieldHint")}</span>}
            </div>
          </div>
          <div className={`mt-1.5 ${fullscreen ? "min-h-0 flex-1" : ""}`}>
            <RichEditor ref={editor} onChange={refreshEditor} />
          </div>
        </div>

        {err && <div className="shrink-0 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600">{err}</div>}

        <div className="flex shrink-0 justify-end gap-2">
          <button onClick={onCancel} className="btn-outline">{t("owner.cancel")}</button>
          <button onClick={save} disabled={busy} className="btn-primary">{busy ? t("owner.saving") : t("owner.saveTemplate")}</button>
        </div>
      </div>

      {/* Right — field palette (hidden in focus mode) */}
      {!focus && (
      <aside className={`space-y-4 ${fullscreen ? "min-h-0 overflow-y-auto pr-1" : ""}`}>
        <div className="card p-4">
          <p className="kicker mb-2">{t("owner.clickToInsertField")}</p>

          <FieldGroup title={t("owner.partnerFills")} Icon={IconFile} fields={OWNER_FIELDS} used={used} onInsert={insert} fieldLabel={fieldLabel} />
          <div className="my-3 divider" />
          <FieldGroup title={t("owner.clientFills")} Icon={IconUsers} fields={CLIENT_FIELDS} used={used} onInsert={insert} fieldLabel={fieldLabel} />

          {custom.length > 0 && (
            <>
              <div className="my-3 divider" />
              <FieldGroup title={t("owner.customFields")} Icon={IconPlus} fields={custom} used={used} onInsert={insert} fieldLabel={fieldLabel} />
            </>
          )}

          <div className="my-3 divider" />
          <p className="kicker mb-1.5">{t("owner.signatureBlock")}</p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={insertSignClient}
              className="flex items-center justify-center gap-1 rounded-lg border border-brand/30 bg-brand/5 px-2 py-2 text-xs font-semibold text-brand transition hover:bg-brand/10"
            >
              ✍️ {t("owner.signClient")}
            </button>
            <button
              type="button"
              onClick={insertSignOwner}
              className="flex items-center justify-center gap-1 rounded-lg border border-brand/30 bg-brand/5 px-2 py-2 text-xs font-semibold text-brand transition hover:bg-brand/10"
            >
              ✍️ {t("owner.signOwner")}
            </button>
          </div>
          <p className="hint">{t("owner.signatureBlockHint")}</p>
          <button
            type="button"
            onClick={insertLogo}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg border border-violet-300 bg-violet-50 px-2.5 py-2 text-sm font-semibold text-violet-700 transition hover:bg-violet-100"
          >
            🖼️ {t("owner.logoBlock")}
          </button>
          <p className="hint">{t("owner.logoBlockHint")}</p>
          <button
            type="button"
            onClick={markOptional}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-2 text-sm font-semibold text-amber-700 transition hover:bg-amber-100"
          >
            ◈ {t("owner.optionalBlock")}
          </button>
          <p className="hint">{t("owner.optionalBlockHint")}</p>
        </div>

        <form onSubmit={addCustom} className="card p-4">
          <p className="kicker mb-2">{t("owner.createNewField")}</p>
          <input className="input mb-2" placeholder={t("owner.fieldNamePlaceholder")} value={cf.label} onChange={(e) => setCf({ ...cf, label: e.target.value })} />
          <div className="mb-2 grid grid-cols-2 gap-2">
            <select className="input" value={cf.type} onChange={(e) => setCf({ ...cf, type: e.target.value as any })}>
              <option value="text">{t("owner.typeText")}</option>
              <option value="number">{t("owner.typeNumber")}</option>
              <option value="date">{t("owner.typeDate")}</option>
            </select>
            <select className="input" value={cf.filled_by} onChange={(e) => setCf({ ...cf, filled_by: e.target.value as any })}>
              <option value="owner">{t("owner.filledByOwner")}</option>
              <option value="client">{t("owner.filledByClient")}</option>
            </select>
          </div>
          <button className="btn-outline w-full"><IconPlus width={15} height={15} /> {t("owner.addAndInsert")}</button>
        </form>
      </aside>
      )}

      {/* Ask for the template name at save time */}
      {nameModalOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4" onClick={() => setNameModalOpen(false)}>
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-card" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-brand-900">{t("owner.templateName")}</h3>
            <p className="mt-1 text-sm text-slate-500">{t("owner.templateNamePlaceholder")}</p>
            <input
              className="input mt-3"
              autoFocus
              placeholder={t("owner.templateNamePlaceholder")}
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") confirmName(); }}
            />
            <div className="mt-4 flex justify-end gap-2">
              <button onClick={() => setNameModalOpen(false)} className="btn-outline">{t("owner.cancel")}</button>
              <button onClick={confirmName} disabled={!nameInput.trim() || busy} className="btn-primary">{busy ? t("owner.saving") : t("owner.saveTemplate")}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function FieldGroup({ title, Icon, fields, used, onInsert, fieldLabel }: any) {
  const { t } = useI18n();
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
                {fieldLabel(f)}
                {on && <span className="text-[10px] font-bold text-accent">{t("owner.addedMark")}</span>}
              </span>
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold tracking-wide text-slate-400">{t(TYPE_BADGE_KEY[f.type])}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
