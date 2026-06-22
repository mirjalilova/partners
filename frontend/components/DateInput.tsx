"use client";
import { useEffect, useState } from "react";

// Date input that always displays/accepts dd/mm/yyyy, but stores ISO (yyyy-mm-dd).
function isoToDisplay(iso: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "";
}
function displayToIso(text: string): string {
  const d = text.replace(/\D/g, "");
  if (d.length !== 8) return "";
  const dd = d.slice(0, 2), mm = d.slice(2, 4), yyyy = d.slice(4);
  if (+mm < 1 || +mm > 12 || +dd < 1 || +dd > 31) return "";
  return `${yyyy}-${mm}-${dd}`;
}

export default function DateInput({
  value,
  onChange,
  className,
}: {
  value: string;
  onChange: (iso: string) => void;
  className?: string;
}) {
  const [text, setText] = useState(isoToDisplay(value));

  useEffect(() => {
    if (displayToIso(text) !== value) setText(isoToDisplay(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  function handle(raw: string) {
    const digits = raw.replace(/\D/g, "").slice(0, 8);
    let out = digits;
    if (digits.length > 4) out = `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
    else if (digits.length > 2) out = `${digits.slice(0, 2)}/${digits.slice(2)}`;
    setText(out);
    onChange(displayToIso(out));
  }

  return (
    <input
      className={className || "input"}
      value={text}
      onChange={(e) => handle(e.target.value)}
      placeholder="kk/oo/yyyy"
      inputMode="numeric"
      maxLength={10}
    />
  );
}
