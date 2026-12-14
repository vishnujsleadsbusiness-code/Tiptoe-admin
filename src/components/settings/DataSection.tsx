"use client";

import { Database, Download, HardDrive, RotateCcw, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { Button, ConfirmDialog } from "@/components/ui";
import { STORAGE_PREFIX } from "@/store/createEntityStore";
import { logActivity, resetDemoData } from "@/store/actions";
import { toast } from "@/store/ui";
import { cn } from "@/utils/cn";
import { formatBytes } from "@/utils/helpers";
import { SectionCard } from "./shared";

const QUOTA = 5 * 1024 * 1024; // typical LocalStorage quota

function readUsage() {
  const keys = Object.keys(localStorage).filter((k) => k.startsWith(STORAGE_PREFIX));
  const rows = keys
    .map((k) => ({ key: k.slice(STORAGE_PREFIX.length), bytes: ((localStorage.getItem(k)?.length ?? 0) + k.length) * 2 }))
    .sort((a, b) => b.bytes - a.bytes);
  return { rows, total: rows.reduce((a, r) => a + r.bytes, 0) };
}

export function DataSection() {
  const [usage, setUsage] = useState(readUsage);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const pct = Math.min(100, (usage.total / QUOTA) * 100);

  const exportData = () => {
    const data: Record<string, unknown> = {};
    Object.keys(localStorage)
      .filter((k) => k.startsWith(STORAGE_PREFIX) && !k.endsWith("auth") && !k.endsWith("session-active"))
      .forEach((k) => {
        try {
          data[k] = JSON.parse(localStorage.getItem(k) ?? "null");
        } catch {
          data[k] = localStorage.getItem(k);
        }
      });
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), app: "tiptoe-admin", data }, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `tiptoe-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    logActivity("settings", "Store data exported");
    toast.success("Backup downloaded", `${Object.keys(data).length} data sets exported.`);
  };

  const importData = async (file?: File | null) => {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as { app?: string; data?: Record<string, unknown> };
      if (parsed.app !== "tiptoe-admin" || !parsed.data) throw new Error("This file is not a TIPTOE backup.");
      Object.entries(parsed.data).forEach(([k, v]) => {
        if (k.startsWith(STORAGE_PREFIX) && !k.endsWith("auth")) localStorage.setItem(k, JSON.stringify(v));
      });
      toast.success("Backup restored", "Reloading with imported data…");
      setTimeout(() => window.location.reload(), 700);
    } catch (e) {
      toast.error("Import failed", e instanceof Error ? e.message : "Invalid JSON file.");
    }
  };

  return (
    <SectionCard title="Data & storage" description="All demo data lives in this browser's LocalStorage." icon={<Database />}>
      <div className="space-y-6">
        <div className="rounded-2xl border border-line bg-bg/40 p-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/10 text-accent">
                <HardDrive className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-medium text-fg">Storage used</p>
                <p className="text-xs text-subtle">
                  {formatBytes(usage.total)} of ~{formatBytes(QUOTA)} ({pct.toFixed(1)}%)
                </p>
              </div>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setUsage(readUsage())}>
              Refresh
            </Button>
          </div>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-card-2">
            <div className={cn("h-full rounded-full", pct > 80 ? "bg-danger" : pct > 60 ? "bg-warning" : "bg-accent")} style={{ width: `${Math.max(pct, 1)}%` }} />
          </div>
          <ul className="mt-4 grid gap-x-6 gap-y-1.5 text-xs sm:grid-cols-2">
            {usage.rows.map((r) => (
              <li key={r.key} className="flex justify-between gap-3 border-b border-line/50 py-1">
                <span className="truncate font-mono text-muted">{r.key}</span>
                <span className="tabular-nums text-subtle">{formatBytes(r.bytes)}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <div className="rounded-2xl border border-line p-4">
            <p className="text-sm font-medium text-fg">Export backup</p>
            <p className="mt-1 text-xs text-subtle">Download every data set as a JSON file.</p>
            <Button variant="secondary" size="sm" className="mt-4" icon={<Download className="h-3.5 w-3.5" />} onClick={exportData}>
              Export JSON
            </Button>
          </div>
          <div className="rounded-2xl border border-line p-4">
            <p className="text-sm font-medium text-fg">Restore backup</p>
            <p className="mt-1 text-xs text-subtle">Import a previously exported JSON file.</p>
            <Button variant="secondary" size="sm" className="mt-4" icon={<Upload className="h-3.5 w-3.5" />} onClick={() => fileRef.current?.click()}>
              Import JSON
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                importData(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </div>
          <div className="rounded-2xl border border-danger/30 bg-danger/5 p-4">
            <p className="text-sm font-medium text-fg">Reset demo data</p>
            <p className="mt-1 text-xs text-subtle">Restore the original mock catalogue, orders and settings.</p>
            <Button variant="danger" size="sm" className="mt-4" icon={<RotateCcw className="h-3.5 w-3.5" />} onClick={() => setConfirmReset(true)}>
              Reset data
            </Button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={() => {
          toast.info("Resetting demo data…");
          resetDemoData();
        }}
        confirmLabel="Reset everything"
        title="Reset all demo data?"
        description="Products, orders, customers, content and settings will be restored to their defaults. Your sign-in session is kept. This cannot be undone."
      />
    </SectionCard>
  );
}
