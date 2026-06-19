"use client";
import { useEffect, useRef, useState } from "react";

/** Canvas signature pad that works with mobile touch and mouse. */
export default function SignaturePad({ onChange }: { onChange: (dataUrl: string | null) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const dirty = useRef(false);
  const [hasInk, setHasInk] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#0f1b2d";

    const pos = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * canvas.width, y: ((e.clientY - r.top) / r.height) * canvas.height };
    };
    const start = (e: PointerEvent) => { drawing.current = true; const p = pos(e); ctx.beginPath(); ctx.moveTo(p.x, p.y); };
    const move = (e: PointerEvent) => { if (!drawing.current) return; const p = pos(e); ctx.lineTo(p.x, p.y); ctx.stroke(); dirty.current = true; if (!hasInk) setHasInk(true); };
    const end = () => { if (!drawing.current) return; drawing.current = false; if (dirty.current) onChange(canvas.toDataURL("image/png")); };

    canvas.addEventListener("pointerdown", start);
    canvas.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    return () => {
      canvas.removeEventListener("pointerdown", start);
      canvas.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
    };
  }, [onChange, hasInk]);

  function clear() {
    const canvas = canvasRef.current!;
    canvas.getContext("2d")!.clearRect(0, 0, canvas.width, canvas.height);
    dirty.current = false;
    setHasInk(false);
    onChange(null);
  }

  return (
    <div>
      <div className="relative">
        <canvas
          ref={canvasRef}
          width={560}
          height={220}
          className="h-44 w-full touch-none rounded-xl border border-slate-300 bg-[linear-gradient(0deg,#f8fafc,white)]"
        />
        {!hasInk && (
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-slate-300">
            ✍️ Shu yerga imzo chizing
          </span>
        )}
        <span className="pointer-events-none absolute bottom-7 left-6 right-6 border-b border-dashed border-slate-300" />
      </div>
      <button type="button" onClick={clear} className="btn-ghost mt-2 px-2 py-1 text-xs">Tozalash</button>
    </div>
  );
}
