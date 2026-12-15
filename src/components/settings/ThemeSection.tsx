"use client";

import { Check, Moon, Palette, RotateCcw, Sun } from "lucide-react";
import { useState } from "react";
import { SURFACES } from "@/components/layout/ThemeSync";
import { Button, Input, Switch } from "@/components/ui";
import { logActivity } from "@/store/actions";
import { useSettingsStore } from "@/store/settings";
import { toast, useUIStore } from "@/store/ui";
import type { StoreSettings } from "@/types";
import { cn } from "@/utils/cn";
import { SectionCard } from "./shared";

const ACCENTS = [
  { name: "Volt", hex: "#C6FF00" },
  { name: "Aqua", hex: "#2DD4BF" },
  { name: "Sky", hex: "#38BDF8" },
  { name: "Violet", hex: "#A78BFA" },
  { name: "Rose", hex: "#FB7185" },
  { name: "Amber", hex: "#FBBF24" },
  { name: "Orange", hex: "#FB923C" },
];

const DEFAULT_THEME: StoreSettings["theme"] = { mode: "light" /* was "dark" */, accent: "#C6FF00", surface: "midnight", reduceMotion: false, compactTables: false };

/** Theme changes apply instantly (live) through ThemeSync and persist to LocalStorage. */
export function ThemeSection() {
  const theme = useSettingsStore((s) => s.settings.theme);
  const updateSection = useSettingsStore((s) => s.updateSection);
  const collapsed = useUIStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useUIStore((s) => s.toggleSidebar);
  const [hexDraft, setHexDraft] = useState<string | null>(null);
  const hexValue = hexDraft ?? theme.accent;
  const hexValid = /^#[0-9a-fA-F]{6}$/.test(hexValue);

  const apply = (patch: Partial<StoreSettings["theme"]>, label: string) => {
    updateSection("theme", patch);
    logActivity("settings", `Theme updated: ${label}`);
  };

  return (
    <SectionCard
      title="Theme settings"
      description="Personalise the admin console. Changes apply instantly and are remembered on this device."
      icon={<Palette />}
      action={
        <Button
          variant="ghost"
          size="sm"
          icon={<RotateCcw className="h-3.5 w-3.5" />}
          onClick={() => {
            updateSection("theme", DEFAULT_THEME);
            setHexDraft(null);
            logActivity("settings", "Theme reset to default");
            toast.success("Theme reset", "Back to the default dark Midnight + Volt look.");
          }}
        >
          Reset to default
        </Button>
      }
    >
      <div className="space-y-8">
        {/* Mode */}
        <div>
          <h3 className="text-sm font-medium text-fg">Appearance</h3>
          <p className="mt-0.5 text-xs text-subtle">Choose a light (day) or dark (night) interface. Also available from the sun/moon button in the top bar.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {(
              [
                { mode: "light", label: "Light mode", hint: "Day · bright surfaces", Icon: Sun, bg: "#F4F5F7", card: "#FFFFFF", line: "#E3E6EB", text: "#0B0D12" },
                { mode: "dark", label: "Dark mode", hint: "Night · easy on the eyes", Icon: Moon, bg: "#090B10", card: "#171B25", line: "#292D38", text: "#FFFFFF" },
              ] as const
            ).map((m) => {
              const active = (theme.mode ?? "light") === m.mode;
              return (
                <button
                  key={m.mode}
                  type="button"
                  onClick={() => apply({ mode: m.mode }, m.label.toLowerCase())}
                  aria-pressed={active}
                  className={cn(
                    "cursor-pointer overflow-hidden rounded-2xl border-2 text-left transition-colors",
                    active ? "border-accent" : "border-line hover:border-subtle",
                  )}
                >
                  <div className="flex h-24 items-center gap-3 p-4" style={{ background: m.bg }}>
                    <span className="flex h-12 w-12 items-center justify-center rounded-xl" style={{ background: m.card, border: `1px solid ${m.line}`, color: m.text }}>
                      <m.Icon className="h-5 w-5" />
                    </span>
                    <div className="flex flex-1 flex-col gap-2">
                      <div className="h-2 w-2/3 rounded-full" style={{ background: m.text, opacity: 0.8 }} />
                      <div className="h-2 w-1/3 rounded-full" style={{ background: theme.accent }} />
                    </div>
                  </div>
                  <div className="flex items-center justify-between bg-card px-3 py-2">
                    <span>
                      <span className="block text-sm font-medium text-fg">{m.label}</span>
                      <span className="block text-[11px] text-subtle">{m.hint}</span>
                    </span>
                    {active && <Check className="h-4 w-4 text-accent" />}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Accent */}
        <div>
          <h3 className="text-sm font-medium text-fg">Accent colour</h3>
          <p className="mt-0.5 text-xs text-subtle">Used for buttons, highlights and charts.</p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {ACCENTS.map((a) => {
              const active = theme.accent.toLowerCase() === a.hex.toLowerCase();
              return (
                <button
                  key={a.hex}
                  type="button"
                  onClick={() => {
                    setHexDraft(null);
                    apply({ accent: a.hex }, `accent ${a.name}`);
                  }}
                  className="group flex cursor-pointer flex-col items-center gap-1.5"
                  aria-label={`${a.name} accent`}
                  aria-pressed={active}
                >
                  <span
                    className={cn(
                      "flex h-10 w-10 items-center justify-center rounded-xl border-2 transition-transform group-hover:scale-110",
                      active ? "border-fg" : "border-transparent",
                    )}
                    style={{ background: a.hex }}
                  >
                    {active && <Check className="h-4 w-4 text-black" strokeWidth={3} />}
                  </span>
                  <span className={cn("text-[11px]", active ? "text-fg" : "text-subtle")}>{a.name}</span>
                </button>
              );
            })}
            <div className="ml-2 flex items-center gap-2 border-l border-line pl-4">
              <input
                type="color"
                value={hexValid ? hexValue : theme.accent}
                onChange={(e) => {
                  setHexDraft(null);
                  apply({ accent: e.target.value.toUpperCase() }, "custom accent");
                }}
                className="h-10 w-12 cursor-pointer rounded-xl border border-line bg-transparent"
                aria-label="Custom accent colour"
              />
              <div className="w-28">
                <Input
                  value={hexValue}
                  onChange={(e) => setHexDraft(e.target.value)}
                  onBlur={() => {
                    if (hexValid) apply({ accent: hexValue.toUpperCase() }, "custom accent");
                    setHexDraft(null);
                  }}
                  error={!hexValid}
                  className="font-mono uppercase"
                  aria-label="Accent hex value"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Surface */}
        <div>
          <h3 className="text-sm font-medium text-fg">Dark mode surface</h3>
          <p className="mt-0.5 text-xs text-subtle">Background depth used when dark mode is on.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {(Object.keys(SURFACES) as (keyof typeof SURFACES)[]).map((key) => {
              const s = SURFACES[key];
              const active = theme.surface === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => apply({ surface: key }, `surface ${s.label}`)}
                  aria-pressed={active}
                  className={cn(
                    "cursor-pointer overflow-hidden rounded-2xl border-2 text-left transition-colors",
                    active ? "border-accent" : "border-line hover:border-subtle",
                  )}
                >
                  <div className="flex h-24 gap-2 p-3" style={{ background: s.bg }}>
                    <div className="w-1/4 rounded-lg" style={{ background: s.sidebar, border: `1px solid ${s.line}` }} />
                    <div className="flex flex-1 flex-col gap-2">
                      <div className="h-6 rounded-md" style={{ background: s.card, border: `1px solid ${s.line}` }} />
                      <div className="flex flex-1 gap-2">
                        <div className="flex-1 rounded-md" style={{ background: s.card, border: `1px solid ${s.line}` }} />
                        <div className="w-1/3 rounded-md" style={{ background: s.card2 }}>
                          <div className="m-1.5 h-1.5 w-1/2 rounded-full" style={{ background: theme.accent }} />
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between bg-card px-3 py-2">
                    <span className="text-sm font-medium text-fg">{s.label}</span>
                    {active && <Check className="h-4 w-4 text-accent" />}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Preferences */}
        <div className="grid gap-3 md:grid-cols-3">
          <div className="rounded-xl border border-line bg-bg/40 p-4">
            <Switch
              checked={theme.reduceMotion}
              onChange={(v) => apply({ reduceMotion: v }, v ? "reduced motion on" : "reduced motion off")}
              label="Reduce motion"
              description="Minimise animations and transitions."
            />
          </div>
          <div className="rounded-xl border border-line bg-bg/40 p-4">
            <Switch
              checked={theme.compactTables}
              onChange={(v) => apply({ compactTables: v }, v ? "compact tables on" : "compact tables off")}
              label="Compact tables"
              description="Denser rows to fit more data."
            />
          </div>
          <div className="rounded-xl border border-line bg-bg/40 p-4">
            <Switch checked={collapsed} onChange={toggleSidebar} label="Collapsed sidebar" description="Icon-only navigation on desktop." />
          </div>
        </div>
      </div>
    </SectionCard>
  );
}
