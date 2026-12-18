"use client";

import { useEffect } from "react";
import { applyLightDefault } from "@/store/actions";
// import { applyLightDefault, clearSampleData, persistSeedData, upgradeCostPrices, upgradeLegacyPhotos, upgradeRemoveDrafts } from "@/store/actions";
// import { usePosStore } from "@/components/pos/posStore";
import { useSettingsStore } from "@/store/settings";

/** Dark-mode surface presets (light mode uses its own palette from globals.css). */
export const SURFACES = {
  midnight: { bg: "#090B10", sidebar: "#10131B", card: "#171B25", card2: "#1E2330", line: "#292D38", label: "Midnight" },
  obsidian: { bg: "#040507", sidebar: "#0A0C10", card: "#111318", card2: "#181B22", line: "#22252D", label: "Obsidian" },
  slate: { bg: "#0F1218", sidebar: "#161A22", card: "#1D222C", card2: "#252B37", line: "#323846", label: "Slate" },
} as const;

const SURFACE_VARS = ["--color-bg", "--color-sidebar", "--color-card", "--color-card-2", "--color-line"] as const;

/** Applies theme settings (mode, accent, surface, motion) to <html>. */
export function ThemeSync() {
  const theme = useSettingsStore((s) => s.settings.theme);

  useEffect(() => {
    // Store data now comes from the server (API), so the old one-time browser data fixes are switched off:
    // if (clearSampleData()) {
    //   usePosStore.getState().clear();
    //   usePosStore.setState({ held: [] });
    // }
    applyLightDefault(); // one time: light mode becomes the default
    // persistSeedData();
    // upgradeLegacyPhotos();
    // upgradeCostPrices();
    // upgradeRemoveDrafts();
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const mode = theme.mode ?? "light"; // was ?? "dark"
    root.dataset.theme = mode;
    root.style.setProperty("--color-accent", theme.accent);
    if (mode === "dark") {
      const s = SURFACES[theme.surface] ?? SURFACES.midnight;
      [s.bg, s.sidebar, s.card, s.card2, s.line].forEach((v, i) => root.style.setProperty(SURFACE_VARS[i], v));
    } else {
      // Let the light palette from globals.css take over.
      SURFACE_VARS.forEach((v) => root.style.removeProperty(v));
    }
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", mode === "dark" ? "#090B10" : "#F4F5F7");
    root.dataset.reduceMotion = String(theme.reduceMotion);
  }, [theme]);

  return null;
}
