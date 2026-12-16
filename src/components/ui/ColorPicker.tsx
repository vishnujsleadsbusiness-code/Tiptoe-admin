"use client";

import { Pipette } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { cn } from "@/utils/cn";

/* ---------- colour maths (hex <-> HSV) ---------- */

type Hsv = { h: number; s: number; v: number };

const clamp = (n: number, min = 0, max = 1) => Math.min(max, Math.max(min, n));

export function normalizeHex(input: string): string | null {
  let v = input.trim().toUpperCase();
  if (!v.startsWith("#")) v = `#${v}`;
  if (/^#[0-9A-F]{3}$/.test(v)) v = `#${v[1]}${v[1]}${v[2]}${v[2]}${v[3]}${v[3]}`;
  return /^#[0-9A-F]{6}$/.test(v) ? v : null;
}

function hexToHsv(hex: string): Hsv {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  let h = 0;
  if (d) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: max ? d / max : 0, v: max };
}

function hsvToHex({ h, s, v }: Hsv): string {
  const f = (n: number) => {
    const k = (n + h / 60) % 6;
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  };
  const to = (x: number) => Math.round(x * 255).toString(16).padStart(2, "0");
  return `#${to(f(5))}${to(f(3))}${to(f(1))}`.toUpperCase();
}

/** Drag handler for an area: calls back with x/y as 0–1 fractions. Works with mouse, pen and touch. */
function useDrag(onMove: (x: number, y: number) => void) {
  const ref = useRef<HTMLDivElement>(null);
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    onMove(clamp((e.clientX - r.left) / r.width), clamp((e.clientY - r.top) / r.height));
  };
  return {
    ref,
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      e.currentTarget.focus();
      move(e);
    },
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e);
    },
  };
}

interface ColorPickerProps {
  value: string;
  onChange: (hex: string) => void;
  label?: string;
  className?: string;
}

/**
 * Colour swatch button that opens the same picker on every device (phones included):
 * a saturation/brightness square, a hue strip, a hex box and (where the browser has it) an eyedropper.
 */
export function ColorPicker({ value, onChange, label = "Pick a colour", className }: ColorPickerProps) {
  const [open, setOpen] = useState(false);
  const [hsv, setHsv] = useState<Hsv>(() => hexToHsv(normalizeHex(value) ?? "#000000"));
  const [text, setText] = useState(value.toUpperCase());
  const wrapRef = useRef<HTMLDivElement>(null);
  const [synced, setSynced] = useState(value.toUpperCase());

  // Follow outside changes (e.g. the hex box next to the swatch) without losing the hue on greys.
  const incoming = normalizeHex(value);
  if (incoming && incoming !== synced) {
    const hex = incoming;
    {
      setSynced(hex);
      const next = hexToHsv(hex);
      setHsv((cur) => (next.s === 0 || next.v === 0 ? { ...next, h: cur.h } : next));
      setText(hex);
    }
  }

  const commit = (next: Hsv) => {
    setHsv(next);
    const hex = hsvToHex(next);
    setText(hex);
    setSynced(hex);
    onChange(hex);
  };

  const sv = useDrag((x, y) => commit({ ...hsv, s: x, v: 1 - y }));
  const hue = useDrag((x) => commit({ ...hsv, h: x * 360 }));

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: globalThis.KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const svKeys = (e: KeyboardEvent) => {
    const step = e.shiftKey ? 0.1 : 0.02;
    const map: Record<string, Partial<Hsv>> = {
      ArrowLeft: { s: clamp(hsv.s - step) },
      ArrowRight: { s: clamp(hsv.s + step) },
      ArrowUp: { v: clamp(hsv.v + step) },
      ArrowDown: { v: clamp(hsv.v - step) },
    };
    if (map[e.key]) {
      e.preventDefault();
      commit({ ...hsv, ...map[e.key] });
    }
  };
  const hueKeys = (e: KeyboardEvent) => {
    const step = e.shiftKey ? 30 : 5;
    if (e.key === "ArrowLeft" || e.key === "ArrowDown") commit({ ...hsv, h: clamp(hsv.h - step, 0, 360) });
    else if (e.key === "ArrowRight" || e.key === "ArrowUp") commit({ ...hsv, h: clamp(hsv.h + step, 0, 360) });
    else return;
    e.preventDefault();
  };

  type EyeDropperCtor = new () => { open: () => Promise<{ sRGBHex: string }> };
  const EyeDropper = typeof window !== "undefined" ? (window as unknown as { EyeDropper?: EyeDropperCtor }).EyeDropper : undefined;
  const pickFromScreen = async () => {
    if (!EyeDropper) return;
    try {
      const { sRGBHex } = await new EyeDropper().open();
      const hex = normalizeHex(sRGBHex);
      if (hex) commit(hexToHsv(hex));
    } catch {
      /* cancelled */
    }
  };

  const current = normalizeHex(value) ?? hsvToHex(hsv);

  return (
    <div ref={wrapRef} className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="block h-7 w-9 cursor-pointer rounded-md border border-line shadow-inner focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
        style={{ background: current }}
      />
      {open && (
        <div role="dialog" aria-label="Colour picker" className="absolute left-0 top-full z-50 mt-2 w-60 max-w-[calc(100vw-2rem)] rounded-xl border border-line bg-card p-3 shadow-2xl">
          {/* Saturation (left→right) and brightness (bottom→top) */}
          <div
            {...sv}
            role="slider"
            tabIndex={0}
            aria-label="Shade (saturation and brightness)"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(hsv.v * 100)}
            aria-valuetext={current}
            onKeyDown={svKeys}
            className="relative h-36 w-full cursor-crosshair touch-none select-none rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
            style={{ background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent), hsl(${hsv.h} 100% 50%)` }}
          >
            <span
              className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.4)]"
              style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: current }}
            />
          </div>

          <div className="mt-3 flex items-center gap-2.5">
            {EyeDropper && (
              <button type="button" onClick={pickFromScreen} aria-label="Pick a colour from the screen" className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted hover:bg-card-2 hover:text-fg">
                <Pipette className="h-4 w-4" />
              </button>
            )}
            <span className="h-8 w-8 shrink-0 rounded-full border border-line" style={{ background: current }} />
            {/* Hue */}
            <div
              {...hue}
              role="slider"
              tabIndex={0}
              aria-label="Hue"
              aria-valuemin={0}
              aria-valuemax={360}
              aria-valuenow={Math.round(hsv.h)}
              onKeyDown={hueKeys}
              className="relative h-3 flex-1 cursor-pointer touch-none select-none rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
              style={{ background: "linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)" }}
            >
              <span
                className="pointer-events-none absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.4)]"
                style={{ left: `${(hsv.h / 360) * 100}%`, background: `hsl(${hsv.h} 100% 50%)` }}
              />
            </div>
          </div>

          <input
            value={text}
            onChange={(e) => {
              let v = e.target.value.toUpperCase().replace(/[^#0-9A-F]/g, "");
              if (v && !v.startsWith("#")) v = `#${v}`;
              v = v.slice(0, 7);
              setText(v);
              const hex = normalizeHex(v);
              if (hex && v.length === 7) commit(hexToHsv(hex));
            }}
            onBlur={() => setText(current)}
            spellCheck={false}
            maxLength={7}
            aria-label="Colour code"
            className="mt-3 h-9 w-full rounded-lg border border-line bg-bg/40 text-center font-mono text-sm uppercase text-fg focus:border-accent/50 focus:outline-none"
          />
          <p className="mt-1 text-center text-[10px] font-medium uppercase tracking-wider text-subtle">Hex</p>
        </div>
      )}
    </div>
  );
}
