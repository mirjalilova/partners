"use client";
import { forwardRef, useImperativeHandle, useRef } from "react";

export type OutlineItem = { index: number; level: number; text: string };

export type RichEditorHandle = {
  insertVariable: (key: string, label: string) => void;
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

const FONT_SIZES = [
  { v: "2", label: "Kichik" },
  { v: "3", label: "Oddiy" },
  { v: "5", label: "Katta" },
  { v: "6", label: "Juda katta" },
];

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
    getHTML() {
      const clone = editorRef.current!.cloneNode(true) as HTMLElement;
      // Convert variable chips back to {{key}} — KEEP all user formatting (bold, align, color...)
      clone.querySelectorAll(".cf-var").forEach((node) => {
        const key = node.getAttribute("data-key") || "";
        node.replaceWith(document.createTextNode(`{{${key}}}`));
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
      const withChips = html.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_m, key) => {
        const label = labels[key] || key;
        return `<span class="cf-var" contenteditable="false" data-key="${key}">${label}</span>`;
      });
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
          title="Shrift o'lchami"
          onMouseDown={(e) => e.stopPropagation()}
          onChange={(e) => { exec("fontSize", e.target.value); e.target.selectedIndex = 0; }}
          className="h-8 rounded-md border border-slate-200 bg-white px-1 text-xs text-slate-600"
          defaultValue=""
        >
          <option value="" disabled>O'lcham</option>
          {FONT_SIZES.map((f) => <option key={f.v} value={f.v}>{f.label}</option>)}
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
