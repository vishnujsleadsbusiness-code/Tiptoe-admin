"use client";

import { useEffect, useRef } from "react";

interface Options {
  enabled?: boolean;
  /** Shortest code accepted. */
  minLength?: number;
  /** Max milliseconds between keystrokes; hardware scanners type far faster than people. */
  maxGap?: number;
}

/**
 * Listens for "keyboard wedge" barcode scanners (USB / Bluetooth), which type the code very fast and
 * finish with Enter. Works while focus is anywhere outside a form field, so the cashier never has to
 * click into the search box first. Inputs marked `data-scan-input` handle their own Enter instead.
 */
export function useBarcodeScanner(onScan: (code: string) => void, { enabled = true, minLength = 3, maxGap = 40 }: Options = {}) {
  const cb = useRef(onScan);
  useEffect(() => {
    cb.current = onScan;
  }, [onScan]);

  useEffect(() => {
    if (!enabled) return;
    let buffer = "";
    let last = 0;

    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      const editable = !!t && (t.isContentEditable || t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT");
      if (editable) {
        buffer = "";
        return;
      }
      const now = performance.now();
      if (now - last > maxGap) buffer = "";
      last = now;

      if (e.key === "Enter") {
        if (buffer.length >= minLength) {
          e.preventDefault();
          cb.current(buffer);
        }
        buffer = "";
        return;
      }
      if (e.key.length === 1) buffer += e.key;
    };

    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [enabled, minLength, maxGap]);
}

let audioCtx: AudioContext | null = null;

/** Short confirmation beep (or a low buzz for errors) using Web Audio: no sound files needed. */
export function scanBeep(kind: "ok" | "error" = "ok") {
  try {
    audioCtx ??= new AudioContext();
    const ctx = audioCtx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = kind === "ok" ? "sine" : "square";
    osc.frequency.value = kind === "ok" ? 1320 : 220;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(kind === "ok" ? 0.15 : 0.08, ctx.currentTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + (kind === "ok" ? 0.12 : 0.25));
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.3);
  } catch {
    /* audio unavailable: silent */
  }
}
