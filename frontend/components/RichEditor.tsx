"use client";
import { forwardRef, useImperativeHandle, useRef } from "react";

export type RichEditorHandle = {
  insertVariable: (key: string, label: string) => void;
  /** HTML matn — variable chiplar {{key}} ga aylantiriladi */
  getHTML: () => string;
  /** Hozir matnda ishlatilgan o'zgaruvchi kalitlari */
  getUsedKeys: () => string[];
  setHTML: (html: string) => void;
};

const TOOLS: { cmd: string; arg?: string; label: string; title: string }[] = [
  { cmd: "bold", label: "B", title: "Qalin" },
  { cmd: "italic", label: "I", title: "Kursiv" },
  { cmd: "underline", label: "U", title: "Tagiga chiziq" },
  { cmd: "formatBlock", arg: "<h1>", label: "H1", title: "Sarlavha" },
  { cmd: "formatBlock", arg: "<h2>", label: "H2", title: "Kichik sarlavha" },
  { cmd: "formatBlock", arg: "<p>", label: "¶", title: "Oddiy matn" },
  { cmd: "insertUnorderedList", label: "• —", title: "Belgili ro'yxat" },
  { cmd: "insertOrderedList", label: "1.", title: "Raqamli ro'yxat" },
  { cmd: "justifyLeft", label: "⯇", title: "Chapga" },
  { cmd: "justifyCenter", label: "≡", title: "Markazga" },
  { cmd: "justifyRight", label: "⯈", title: "O'ngga" },
];

const RichEditor = forwardRef<RichEditorHandle, { placeholder?: string }>(function RichEditor(
  { placeholder = "Shartnoma matnini shu yerga yozing..." },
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
    document.execCommand(cmd, false, arg);
  }

  useImperativeHandle(ref, () => ({
    insertVariable(key, label) {
      const el = editorRef.current!;
      el.focus();
      // saqlangan kursor pozitsiyasini tiklash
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
  }));

  return (
    <div className="rounded-xl border border-slate-300 shadow-sm">
      <div className="flex flex-wrap items-center gap-0.5 rounded-t-xl border-b border-slate-200 bg-slate-50 p-1.5">
        {TOOLS.map((t, i) => (
          <button
            key={i}
            type="button"
            title={t.title}
            onMouseDown={(e) => { e.preventDefault(); exec(t.cmd, t.arg); }}
            className="cf-toolbar-btn"
          >
            <span className={t.cmd === "bold" ? "font-bold" : t.cmd === "italic" ? "italic" : t.cmd === "underline" ? "underline" : ""}>
              {t.label}
            </span>
          </button>
        ))}
      </div>
      <div
        ref={editorRef}
        className="cf-editor"
        contentEditable
        suppressContentEditableWarning
        data-placeholder={placeholder}
        onKeyUp={saveSelection}
        onMouseUp={saveSelection}
        onBlur={saveSelection}
      />
    </div>
  );
});

export default RichEditor;
