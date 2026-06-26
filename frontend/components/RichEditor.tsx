"use client";
import { forwardRef, useImperativeHandle, useRef } from "react";

export type OutlineItem = { index: number; level: number; text: string };

export type RichEditorHandle = {
  insertVariable: (key: string, label: string) => void;
  /** Insert the combined (legacy) signature-block placeholder where the cursor is */
  insertSignatureBlock: () => void;
  /** Insert the client-only signature zone */
  insertSignClient: () => void;
  /** Insert the owner-only signature zone */
  insertSignOwner: () => void;
  /** Insert the partner-logo placeholder where the cursor is */
  insertLogoBlock: () => void;
  /** Wrap the current selection in an optional section (owner can toggle it on/off) */
  markOptional: (key: string, label: string) => void;
  /** True if some text is currently selected inside the editor */
  hasSelection: () => boolean;
  /** HTML text — variable chips are converted to {{key}} */
  getHTML: () => string;
  /** Variable keys currently used in the text */
  getUsedKeys: () => string[];
  setHTML: (html: string) => void;
  /** Load saved content: {{key}} placeholders become editable chips again */
  loadContent: (html: string, labels?: Record<string, string>) => void;
  /** Document outline — the headings (h1/h2/h3) in order */
  getOutline: () => OutlineItem[];
  /** Scroll the n-th heading into view */
  scrollToHeading: (index: number) => void;
};

type Btn = { cmd: string; arg?: string; label: string; title: string; cls?: string };
// Toolbar groups (separated by null)
const GROUPS: (Btn | null)[] = [
  { cmd: "bold", label: "B", title: "Qalin", cls: "font-bold" },
  { cmd: "italic", label: "I", title: "Kursiv", cls: "italic" },
  { cmd: "underline", label: "U", title: "Tagiga chiziq", cls: "underline" },
  { cmd: "strikeThrough", label: "S", title: "O'chirilgan", cls: "line-through" },
  null,
  { cmd: "formatBlock", arg: "<h1>", label: "H1", title: "Katta sarlavha" },
  { cmd: "formatBlock", arg: "<h2>", label: "H2", title: "O'rta sarlavha" },
  { cmd: "formatBlock", arg: "<h3>", label: "H3", title: "Kichik sarlavha" },
  { cmd: "formatBlock", arg: "<p>", label: "¶", title: "Oddiy matn" },
  null,
  { cmd: "insertUnorderedList", label: "•", title: "Belgili ro'yxat" },
  { cmd: "insertOrderedList", label: "1.", title: "Raqamli ro'yxat" },
  null,
  { cmd: "justifyLeft", label: "⯇", title: "Chapga" },
  { cmd: "justifyCenter", label: "≡", title: "Markazga" },
  { cmd: "justifyRight", label: "⯈", title: "O'ngga" },
  { cmd: "justifyFull", label: "☰", title: "Ikki chetga" },
  null,
  { cmd: "removeFormat", label: "⌫", title: "Formatni tozalash" },
  { cmd: "undo", label: "↶", title: "Orqaga" },
  { cmd: "redo", label: "↷", title: "Oldinga" },
];

// Point sizes — applied as inline `font-size` (pt), which LibreOffice honors in the PDF.
const FONT_SIZES = ["8", "9", "10", "11", "12", "14", "16", "18", "20", "24", "28"];

// A line that starts with "1.", "1.1.", "2)" — treated as a numbered section.
const NUM_RE = /^\s*(\d+(?:\.\d+)*)[.)]\s+\S/;

// Outline = headings (h1/h2/h3) + numbered lines, in document order.
function outlineTargets(root: HTMLElement | null): { el: HTMLElement; level: number; text: string }[] {
  if (!root) return [];
  const out: { el: HTMLElement; level: number; text: string }[] = [];
  Array.from(root.children).forEach((node) => {
    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();
    const text = (el.textContent || "").trim();
    if (tag === "h1" || tag === "h2" || tag === "h3") {
      out.push({ el, level: Number(tag[1]), text });
    } else if (NUM_RE.test(text)) {
      const m = text.match(/^\s*(\d+(?:\.\d+)*)/);
      const level = m ? Math.min(3, m[1].split(".").length) : 1;
      out.push({ el, level, text });
    }
  });
  return out;
}

// HTML for a resizable signature zone chip (used when loading saved content)
function zoneHtml(dataBlock: string, label: string, w?: string, h?: string): string {
  return `<div class="cf-sign-zone-edit" contenteditable="false" data-block="${dataBlock}" style="width:${w || "320"}px;height:${h || "118"}px">${label}</div>`;
}

const RichEditor = forwardRef<RichEditorHandle, { placeholder?: string; onChange?: () => void }>(function RichEditor(
  { placeholder = "Shartnoma matnini shu yerga yozing...", onChange },
  ref
) {
  const editorRef = useRef<HTMLDivElement>(null);
  const savedRange = useRef<Range | null>(null);

  function saveSelection() {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && editorRef.current?.contains(sel.anchorNode)) {
      savedRange.current = sel.getRangeAt(0).cloneRange();
    }
  }

  function exec(cmd: string, arg?: string) {
    editorRef.current?.focus();
    try {
      document.execCommand("defaultParagraphSeparator", false, "p");
    } catch {}
    document.execCommand(cmd, false, arg);
    saveSelection();
  }

  // Apply an explicit point size to the selection. execCommand("fontSize") only
  // supports the legacy 1-7 scale (which LibreOffice ignores), so we tag with size 7
  // and convert those <font> nodes to <span style="font-size: Npt"> — honored in the PDF.
  function applyFontSize(pt: string) {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    const sel = window.getSelection();
    if (sel && savedRange.current) {
      sel.removeAllRanges();
      sel.addRange(savedRange.current);
    }
    if (!sel || sel.isCollapsed) return; // nothing selected — size applies to a selection
    document.execCommand("fontSize", false, "7");
    el.querySelectorAll('font[size="7"]').forEach((f) => {
      const span = document.createElement("span");
      span.style.fontSize = `${pt}pt`;
      while (f.firstChild) span.appendChild(f.firstChild);
      f.replaceWith(span);
    });
    saveSelection();
    onChange?.();
  }

  // Insert a non-editable block chip (signatures / logo) at the cursor.
  function insertChip(className: string, dataBlock: string, label: string) {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    const sel = window.getSelection()!;
    if (savedRange.current) {
      sel.removeAllRanges();
      sel.addRange(savedRange.current);
    }
    const block = document.createElement("span");
    block.className = className;
    block.setAttribute("contenteditable", "false");
    block.setAttribute("data-block", dataBlock);
    block.textContent = label;
    const space = document.createTextNode(" ");
    const range = sel.rangeCount ? sel.getRangeAt(0) : null;
    if (range && el.contains(range.commonAncestorContainer)) {
      range.deleteContents();
      range.insertNode(space);
      range.insertNode(block);
      range.setStartAfter(space);
      range.collapse(true);
      sel.removeAllRanges();
      sel.addRange(range);
    } else {
      el.appendChild(block);
      el.appendChild(space);
    }
    saveSelection();
    onChange?.();
  }

  // Insert a RESIZABLE signature zone box (the author drags its corner to set the area).
  function insertSignZone(dataBlock: string, label: string) {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    const sel = window.getSelection()!;
    if (savedRange.current) {
      sel.removeAllRanges();
      sel.addRange(savedRange.current);
    }
    const zone = document.createElement("div");
    zone.className = "cf-sign-zone-edit";
    zone.setAttribute("contenteditable", "false");
    zone.setAttribute("data-block", dataBlock);
    zone.style.width = "320px";
    zone.style.height = "118px";
    zone.textContent = label;
    const space = document.createTextNode(" ");
    const range = sel.rangeCount ? sel.getRangeAt(0) : null;
    if (range && el.contains(range.commonAncestorContainer)) {
      range.deleteContents();
      range.insertNode(space);
      range.insertNode(zone);
      range.setStartAfter(space);
      range.collapse(true);
      sel.removeAllRanges();
      sel.addRange(range);
    } else {
      el.appendChild(zone);
      el.appendChild(space);
    }
    saveSelection();
    onChange?.();
  }

  useImperativeHandle(ref, () => ({
    insertVariable(key, label) {
      const el = editorRef.current!;
      el.focus();
      const sel = window.getSelection()!;
      if (savedRange.current) {
        sel.removeAllRanges();
        sel.addRange(savedRange.current);
      }
      const chip = document.createElement("span");
      chip.className = "cf-var";
      chip.setAttribute("contenteditable", "false");
      chip.setAttribute("data-key", key);
      chip.textContent = label;
      const space = document.createTextNode(" ");

      const range = sel.rangeCount ? sel.getRangeAt(0) : null;
      if (range && el.contains(range.commonAncestorContainer)) {
        range.deleteContents();
        range.insertNode(space);
        range.insertNode(chip);
        range.setStartAfter(space);
        range.collapse(true);
        sel.removeAllRanges();
        sel.addRange(range);
      } else {
        el.appendChild(chip);
        el.appendChild(space);
      }
      saveSelection();
    },
    insertSignatureBlock() {
      insertChip("cf-sigblock", "signatures", "✍️ IMZO BLOKI");
    },
    insertSignClient() {
      insertSignZone("sign-client", "✍️ MIJOZ IMZOSI");
    },
    insertSignOwner() {
      insertSignZone("sign-owner", "✍️ BIZNES IMZOSI");
    },
    insertLogoBlock() {
      insertChip("cf-logoblock", "logo", "🖼️ LOGO");
    },
    markOptional(key, label) {
      const el = editorRef.current;
      if (!el) return;
      el.focus();
      const sel = window.getSelection();
      if (sel && savedRange.current) { sel.removeAllRanges(); sel.addRange(savedRange.current); }
      if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return; // a selection is required
      const range = sel.getRangeAt(0);
      const frag = range.extractContents();
      const wrap = document.createElement("div");
      wrap.className = "cf-optblock";
      wrap.setAttribute("data-key", key);
      wrap.setAttribute("data-label", label);
      const head = document.createElement("div");
      head.className = "cf-optblock-head";
      head.setAttribute("contenteditable", "false");
      head.textContent = `◈ ${label}`;
      wrap.appendChild(head);
      wrap.appendChild(frag);
      range.insertNode(wrap);
      saveSelection();
      onChange?.();
    },
    hasSelection() {
      const r = savedRange.current;
      if (r && !r.collapsed && editorRef.current?.contains(r.commonAncestorContainer)) return true;
      const sel = window.getSelection();
      return !!(sel && sel.rangeCount && !sel.isCollapsed &&
        editorRef.current?.contains(sel.getRangeAt(0).commonAncestorContainer));
    },
    getHTML() {
      const clone = editorRef.current!.cloneNode(true) as HTMLElement;
      // Convert variable chips back to {{key}} — KEEP all user formatting (bold, align, color...)
      clone.querySelectorAll(".cf-var").forEach((node) => {
        const key = node.getAttribute("data-key") || "";
        node.replaceWith(document.createTextNode(`{{${key}}}`));
      });
      // Legacy combined signature chip -> marker
      clone.querySelectorAll(".cf-sigblock").forEach((node) => {
        node.replaceWith(document.createTextNode("[[CF_SIGNATURES]]"));
      });
      // Resizable signature zones -> size marker. Also make their placement reliable:
      // honour the justify buttons OR manual space-padding by setting a REAL text-align on
      // the line and removing the padding — otherwise the wide block wraps to the left in the PDF.
      clone.querySelectorAll(".cf-sign-zone-edit").forEach((node) => {
        const zel = node as HTMLElement;
        const b = zel.getAttribute("data-block");
        const w = Math.round(parseFloat(zel.style.width) || 320);
        const h = Math.round(parseFloat(zel.style.height) || 118);
        const tag = b === "sign-owner" ? "CF_SIGN_OWNER" : "CF_SIGN_CLIENT";
        const block = (zel.closest("div,p,li,td,h1,h2,h3,blockquote") as HTMLElement | null) || zel.parentElement;
        // 1) explicit alignment from any ancestor (justify buttons / align attr / <center>)
        let align = "";
        for (let n: HTMLElement | null = zel; n; n = n.parentElement) {
          const ta = (n.style?.textAlign || n.getAttribute?.("align") || "").toLowerCase();
          if (ta === "right" || ta === "center" || ta === "left") { align = ta; break; }
          if (n.tagName === "CENTER") { align = "center"; break; }
          if (n === clone) break;
        }
        // 2) otherwise infer from manual leading whitespace padding before the zone
        if (!align && block && block !== clone && /^[\s ]{6,}/.test(block.textContent || "")) align = "right";
        // Apply it as a real alignment on the line, and strip the manual padding so it doesn't wrap.
        if ((align === "right" || align === "center") && block && block !== clone) {
          block.style.textAlign = align;
          let n: ChildNode | null = block.firstChild;
          while (n && n.nodeType === 3 && !(n.textContent || "").replace(/[\s ]/g, "")) {
            const next = n.nextSibling; n.remove(); n = next; // drop whitespace-only leading nodes
          }
          if (n && n.nodeType === 3) n.textContent = (n.textContent || "").replace(/^[\s ]+/, "");
        }
        node.replaceWith(document.createTextNode(`[[${tag}:${w}x${h}]]`));
      });
      // Convert the logo-block chip back to its marker
      clone.querySelectorAll(".cf-logoblock").forEach((node) => {
        node.replaceWith(document.createTextNode("[[CF_LOGO]]"));
      });
      // Optional sections -> HTML comment markers wrapping the inner content
      clone.querySelectorAll(".cf-optblock").forEach((node) => {
        const key = node.getAttribute("data-key") || "opt";
        const label = node.getAttribute("data-label") || "";
        node.querySelector(".cf-optblock-head")?.remove();
        const frag = document.createDocumentFragment();
        frag.appendChild(document.createComment(`CFOPT:${key}:${label}`));
        while (node.firstChild) frag.appendChild(node.firstChild);
        frag.appendChild(document.createComment(`/CFOPT:${key}`));
        node.replaceWith(frag);
      });
      return clone.innerHTML;
    },
    getUsedKeys() {
      const keys = new Set<string>();
      editorRef.current!.querySelectorAll(".cf-var").forEach((n) => {
        const k = n.getAttribute("data-key");
        if (k) keys.add(k);
      });
      return [...keys];
    },
    setHTML(html) {
      if (editorRef.current) editorRef.current.innerHTML = html;
    },
    loadContent(html, labels = {}) {
      const withChips = html
        .replace(/<!--CFOPT:([A-Za-z0-9_]+):([^>]*?)-->([\s\S]*?)<!--\/CFOPT:\1-->/g, (_m, key, label, inner) =>
          `<div class="cf-optblock" data-key="${key}" data-label="${label}"><div class="cf-optblock-head" contenteditable="false">◈ ${label}</div>${inner}</div>`)
        .replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_m, key) => {
          const label = labels[key] || key;
          return `<span class="cf-var" contenteditable="false" data-key="${key}">${label}</span>`;
        })
        .replace(/\[\[CF_SIGN_CLIENT(?::(\d+)x(\d+))?\]\]/g, (_m, w, h) => zoneHtml("sign-client", "✍️ MIJOZ IMZOSI", w, h))
        .replace(/\[\[CF_SIGN_OWNER(?::(\d+)x(\d+))?\]\]/g, (_m, w, h) => zoneHtml("sign-owner", "✍️ BIZNES IMZOSI", w, h))
        .replace(/\[\[CF_SIGNATURES\]\]/g, `<span class="cf-sigblock" contenteditable="false" data-block="signatures">✍️ IMZO BLOKI</span>`)
        .replace(/\[\[CF_LOGO\]\]/g, `<span class="cf-logoblock" contenteditable="false" data-block="logo">🖼️ LOGO</span>`);
      if (editorRef.current) editorRef.current.innerHTML = withChips;
    },
    getOutline() {
      return outlineTargets(editorRef.current).map((tgt, i) => ({ index: i, level: tgt.level, text: tgt.text }));
    },
    scrollToHeading(index) {
      const el = outlineTargets(editorRef.current)[index]?.el;
      if (!el) return;
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.add("cf-flash");
      setTimeout(() => el.classList.remove("cf-flash"), 1300);
    },
  }));

  return (
    <div className="flex h-full flex-col rounded-xl border border-slate-300 shadow-sm">
      <div className="flex flex-wrap items-center gap-0.5 rounded-t-xl border-b border-slate-200 bg-slate-50 p-1.5">
        {GROUPS.map((t, i) =>
          t === null ? (
            <span key={i} className="mx-1 h-5 w-px bg-slate-300" />
          ) : (
            <button
              key={i}
              type="button"
              title={t.title}
              onMouseDown={(e) => { e.preventDefault(); exec(t.cmd, t.arg); }}
              className="cf-toolbar-btn"
            >
              <span className={t.cls}>{t.label}</span>
            </button>
          )
        )}
        <span className="mx-1 h-5 w-px bg-slate-300" />
        {/* Font size */}
        <select
          title="Shrift o'lchami (avval matnni belgilang)"
          onMouseDown={(e) => e.stopPropagation()}
          onChange={(e) => { applyFontSize(e.target.value); e.target.selectedIndex = 0; }}
          className="h-8 rounded-md border border-slate-200 bg-white px-1 text-xs text-slate-600"
          defaultValue=""
        >
          <option value="" disabled>O'lcham</option>
          {FONT_SIZES.map((f) => <option key={f} value={f}>{f} pt</option>)}
        </select>
        {/* Text color */}
        <label title="Matn rangi" className="cf-toolbar-btn relative cursor-pointer">
          <span className="font-bold text-brand">A</span>
          <input
            type="color"
            onMouseDown={(e) => e.stopPropagation()}
            onChange={(e) => exec("foreColor", e.target.value)}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>
      </div>
      <div
        ref={editorRef}
        className="cf-editor flex-1"
        contentEditable
        suppressContentEditableWarning
        data-placeholder={placeholder}
        onInput={() => onChange?.()}
        onKeyUp={saveSelection}
        onMouseUp={saveSelection}
        onBlur={saveSelection}
        onPaste={(e) => {
          // Paste as plain text — strips foreign formatting (e.g. dark code-block styling)
          e.preventDefault();
          const text = e.clipboardData.getData("text/plain");
          document.execCommand("insertText", false, text);
        }}
      />
    </div>
  );
});

export default RichEditor;
