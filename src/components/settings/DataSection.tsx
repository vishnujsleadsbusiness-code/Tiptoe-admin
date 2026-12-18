"use client";

import { Database, Download, HardDrive, MonitorUp, RefreshCw, RotateCcw, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { Button, ConfirmDialog } from "@/components/ui";
import { api, API_URL, errorMessage } from "@/lib/api";
import { STORAGE_PREFIX } from "@/store/createEntityStore";
import { logActivity, resetDemoData } from "@/store/actions";
import {
  useActivityStore,
  useBannerStore,
  useBrandStore,
  useCategoryStore,
  useCouponStore,
  useCustomerStore,
  useNotificationStore,
  useOrderStore,
  useProductStore,
  useReviewStore,
  useStockHistoryStore,
} from "@/store/entities";
import { loadAll, useSyncStore } from "@/store/sync";
import { toast } from "@/store/ui";
import { SectionCard } from "./shared";

/** Data sets as the server names them, with how many records are loaded. */
function useCounts() {
  return [
    ["Products", useProductStore((s) => s.items.length)],
    ["Categories", useCategoryStore((s) => s.items.length)],
    ["Brands", useBrandStore((s) => s.items.length)],
    ["Orders", useOrderStore((s) => s.items.length)],
    ["Customers", useCustomerStore((s) => s.items.length)],
    ["Coupons", useCouponStore((s) => s.items.length)],
    ["Banners", useBannerStore((s) => s.items.length)],
    ["Reviews", useReviewStore((s) => s.items.length)],
    ["Stock history", useStockHistoryStore((s) => s.items.length)],
    ["Activity (latest)", useActivityStore((s) => s.items.length)],
    ["Notifications", useNotificationStore((s) => s.items.length)],
  ] as const;
}

const LIST_KEYS = ["products", "categories", "brands", "orders", "customers", "coupons", "banners", "reviews", "stock-history", "activities", "notifications"];
const COPIED_FLAG = `${STORAGE_PREFIX}browser-data-copied`;

/** Data this browser saved before the admin panel used the server (old LocalStorage keys). */
function readBrowserData() {
  if (typeof window === "undefined" || localStorage.getItem(COPIED_FLAG)) return null;
  const data: Record<string, unknown> = {};
  let records = 0;
  for (const key of [...LIST_KEYS, "settings", "content"]) {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${key}`);
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as { state?: { items?: unknown[] } };
      const n = Array.isArray(parsed?.state?.items) ? parsed.state.items.length : 0;
      if (LIST_KEYS.includes(key) && !n) continue;
      records += n;
      data[`${STORAGE_PREFIX}${key}`] = parsed;
    } catch {
      // unreadable: skip
    }
  }
  return records ? { data, records } : null;
}

const DB_LABEL = { firebase: "Firebase Firestore", mysql: "MySQL" } as const;

export function DataSection() {
  const counts = useCounts();
  const database = useSyncStore((s) => s.database);
  const loadedAt = useSyncStore((s) => s.loadedAt);
  const [confirmReset, setConfirmReset] = useState(false);
  const [busy, setBusy] = useState<null | "refresh" | "export" | "import" | "copy">(null);
  const [browserData, setBrowserData] = useState(readBrowserData);
  const fileRef = useRef<HTMLInputElement>(null);
  const total = counts.reduce((a, [, n]) => a + n, 0);

  const refresh = async () => {
    setBusy("refresh");
    await loadAll({ silent: true });
    setBusy(null);
    toast.success("Data refreshed", "Everything was loaded again from the server.");
  };

  const exportData = async () => {
    setBusy("export");
    try {
      const backup = await api<Record<string, unknown>>("GET", "/api/admin/export");
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `tiptoe-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      logActivity("settings", "Store data exported");
      toast.success("Backup downloaded", `${total} records exported from the database.`);
    } catch (e) {
      toast.error("Export failed", errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const importData = async (file?: File | null) => {
    if (!file) return;
    setBusy("import");
    try {
      const backup = JSON.parse(await file.text()) as { app?: string };
      if (backup.app !== "tiptoe-admin") throw new Error("This file is not a TIPTOE backup.");
      const res = await api<{ counts: Record<string, number> }>("POST", "/api/admin/import", { mode: "replace", backup });
      await loadAll({ silent: true });
      logActivity("settings", "Store data restored from a backup");
      const n = Object.values(res.counts).reduce((a, b) => a + b, 0);
      toast.success("Backup restored", `${n} records saved to the database.`);
    } catch (e) {
      toast.error("Import failed", e instanceof SyntaxError ? "Invalid JSON file." : errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const copyBrowserData = async () => {
    if (!browserData) return;
    setBusy("copy");
    try {
      const res = await api<{ counts: Record<string, number> }>("POST", "/api/admin/import", {
        mode: "merge",
        backup: { app: "tiptoe-admin", data: browserData.data },
      });
      localStorage.setItem(COPIED_FLAG, new Date().toISOString());
      setBrowserData(null);
      await loadAll({ silent: true });
      const n = Object.values(res.counts).reduce((a, b) => a + b, 0);
      logActivity("settings", "Data saved in this browser was copied to the database");
      toast.success("Copied to the database", `${n} records from this browser are now on the server.`);
    } catch (e) {
      toast.error("Copy failed", errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <SectionCard title="Data & storage" description="All store data is saved on the server database." icon={<Database />}>
      <div className="space-y-6">
        <div className="rounded-2xl border border-line bg-bg/40 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/10 text-accent">
                <HardDrive className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-medium text-fg">{database ? DB_LABEL[database] : "Server database"}</p>
                <p className="text-xs text-subtle">
                  {total} records loaded{loadedAt ? ` · ${new Date(loadedAt).toLocaleTimeString()}` : ""} · API {API_URL}
                </p>
              </div>
            </div>
            <Button variant="ghost" size="sm" loading={busy === "refresh"} icon={<RefreshCw className="h-3.5 w-3.5" />} onClick={refresh}>
              Refresh
            </Button>
          </div>
          <ul className="mt-4 grid gap-x-6 gap-y-1.5 text-xs sm:grid-cols-2">
            {counts.map(([label, n]) => (
              <li key={label} className="flex justify-between gap-3 border-b border-line/50 py-1">
                <span className="truncate text-muted">{label}</span>
                <span className="tabular-nums text-subtle">{n}</span>
              </li>
            ))}
          </ul>
        </div>

        {browserData && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-accent/30 bg-accent/5 p-4">
            <div className="min-w-0">
              <p className="text-sm font-medium text-fg">Data saved in this browser</p>
              <p className="mt-1 text-xs text-subtle">
                {browserData.records} records were saved here before the admin panel used the server. Copy them to the database so
                they are not lost.
              </p>
            </div>
            <Button size="sm" loading={busy === "copy"} icon={<MonitorUp className="h-3.5 w-3.5" />} onClick={copyBrowserData}>
              Copy to database
            </Button>
          </div>
        )}

        <div className="grid gap-3 md:grid-cols-3">
          <div className="rounded-2xl border border-line p-4">
            <p className="text-sm font-medium text-fg">Export backup</p>
            <p className="mt-1 text-xs text-subtle">Download every data set from the database as a JSON file.</p>
            <Button variant="secondary" size="sm" className="mt-4" loading={busy === "export"} icon={<Download className="h-3.5 w-3.5" />} onClick={exportData}>
              Export JSON
            </Button>
          </div>
          <div className="rounded-2xl border border-line p-4">
            <p className="text-sm font-medium text-fg">Restore backup</p>
            <p className="mt-1 text-xs text-subtle">Import a previously exported JSON file into the database.</p>
            <Button variant="secondary" size="sm" className="mt-4" loading={busy === "import"} icon={<Upload className="h-3.5 w-3.5" />} onClick={() => fileRef.current?.click()}>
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
            <p className="text-sm font-medium text-fg">Delete all data</p>
            <p className="mt-1 text-xs text-subtle">Remove every product, order, customer and setting from the database.</p>
            <Button variant="danger" size="sm" className="mt-4" icon={<RotateCcw className="h-3.5 w-3.5" />} onClick={() => setConfirmReset(true)}>
              Delete data
            </Button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={() => {
          toast.info("Deleting all data…");
          resetDemoData();
        }}
        confirmLabel="Delete everything"
        title="Delete all store data?"
        description="Products, orders, customers, stock history, content and settings will be deleted from the database for every device. Your sign-in account is kept. Export a backup first if you may need it. This cannot be undone."
      />
    </SectionCard>
  );
}

// ------------------------------------------------------------------
// Previous version (data kept in this browser's LocalStorage), kept for reference.
// ------------------------------------------------------------------
// "use client";
// 
// import { Database, Download, HardDrive, RotateCcw, Upload } from "lucide-react";
// import { useRef, useState } from "react";
// import { Button, ConfirmDialog } from "@/components/ui";
// import { STORAGE_PREFIX } from "@/store/createEntityStore";
// import { logActivity, resetDemoData } from "@/store/actions";
// import { toast } from "@/store/ui";
// import { cn } from "@/utils/cn";
// import { formatBytes } from "@/utils/helpers";
// import { SectionCard } from "./shared";
// 
// const QUOTA = 5 * 1024 * 1024; // typical LocalStorage quota
// 
// function readUsage() {
//   const keys = Object.keys(localStorage).filter((k) => k.startsWith(STORAGE_PREFIX));
//   const rows = keys
//     .map((k) => ({ key: k.slice(STORAGE_PREFIX.length), bytes: ((localStorage.getItem(k)?.length ?? 0) + k.length) * 2 }))
//     .sort((a, b) => b.bytes - a.bytes);
//   return { rows, total: rows.reduce((a, r) => a + r.bytes, 0) };
// }
// 
// export function DataSection() {
//   const [usage, setUsage] = useState(readUsage);
//   const [confirmReset, setConfirmReset] = useState(false);
//   const fileRef = useRef<HTMLInputElement>(null);
//   const pct = Math.min(100, (usage.total / QUOTA) * 100);
// 
//   const exportData = () => {
//     const data: Record<string, unknown> = {};
//     Object.keys(localStorage)
//       .filter((k) => k.startsWith(STORAGE_PREFIX) && !k.endsWith("auth") && !k.endsWith("session-active"))
//       .forEach((k) => {
//         try {
//           data[k] = JSON.parse(localStorage.getItem(k) ?? "null");
//         } catch {
//           data[k] = localStorage.getItem(k);
//         }
//       });
//     const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), app: "tiptoe-admin", data }, null, 2)], {
//       type: "application/json",
//     });
//     const url = URL.createObjectURL(blob);
//     const a = document.createElement("a");
//     a.href = url;
//     a.download = `tiptoe-backup-${new Date().toISOString().slice(0, 10)}.json`;
//     a.click();
//     URL.revokeObjectURL(url);
//     logActivity("settings", "Store data exported");
//     toast.success("Backup downloaded", `${Object.keys(data).length} data sets exported.`);
//   };
// 
//   const importData = async (file?: File | null) => {
//     if (!file) return;
//     try {
//       const parsed = JSON.parse(await file.text()) as { app?: string; data?: Record<string, unknown> };
//       if (parsed.app !== "tiptoe-admin" || !parsed.data) throw new Error("This file is not a TIPTOE backup.");
//       Object.entries(parsed.data).forEach(([k, v]) => {
//         if (k.startsWith(STORAGE_PREFIX) && !k.endsWith("auth")) localStorage.setItem(k, JSON.stringify(v));
//       });
//       toast.success("Backup restored", "Reloading with imported data…");
//       setTimeout(() => window.location.reload(), 700);
//     } catch (e) {
//       toast.error("Import failed", e instanceof Error ? e.message : "Invalid JSON file.");
//     }
//   };
// 
//   return (
//     <SectionCard title="Data & storage" description="All demo data lives in this browser's LocalStorage." icon={<Database />}>
//       <div className="space-y-6">
//         <div className="rounded-2xl border border-line bg-bg/40 p-5">
//           <div className="flex items-center justify-between gap-3">
//             <div className="flex items-center gap-3">
//               <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/10 text-accent">
//                 <HardDrive className="h-5 w-5" />
//               </span>
//               <div>
//                 <p className="text-sm font-medium text-fg">Storage used</p>
//                 <p className="text-xs text-subtle">
//                   {formatBytes(usage.total)} of ~{formatBytes(QUOTA)} ({pct.toFixed(1)}%)
//                 </p>
//               </div>
//             </div>
//             <Button variant="ghost" size="sm" onClick={() => setUsage(readUsage())}>
//               Refresh
//             </Button>
//           </div>
//           <div className="mt-4 h-2 overflow-hidden rounded-full bg-card-2">
//             <div className={cn("h-full rounded-full", pct > 80 ? "bg-danger" : pct > 60 ? "bg-warning" : "bg-accent")} style={{ width: `${Math.max(pct, 1)}%` }} />
//           </div>
//           <ul className="mt-4 grid gap-x-6 gap-y-1.5 text-xs sm:grid-cols-2">
//             {usage.rows.map((r) => (
//               <li key={r.key} className="flex justify-between gap-3 border-b border-line/50 py-1">
//                 <span className="truncate font-mono text-muted">{r.key}</span>
//                 <span className="tabular-nums text-subtle">{formatBytes(r.bytes)}</span>
//               </li>
//             ))}
//           </ul>
//         </div>
// 
//         <div className="grid gap-3 md:grid-cols-3">
//           <div className="rounded-2xl border border-line p-4">
//             <p className="text-sm font-medium text-fg">Export backup</p>
//             <p className="mt-1 text-xs text-subtle">Download every data set as a JSON file.</p>
//             <Button variant="secondary" size="sm" className="mt-4" icon={<Download className="h-3.5 w-3.5" />} onClick={exportData}>
//               Export JSON
//             </Button>
//           </div>
//           <div className="rounded-2xl border border-line p-4">
//             <p className="text-sm font-medium text-fg">Restore backup</p>
//             <p className="mt-1 text-xs text-subtle">Import a previously exported JSON file.</p>
//             <Button variant="secondary" size="sm" className="mt-4" icon={<Upload className="h-3.5 w-3.5" />} onClick={() => fileRef.current?.click()}>
//               Import JSON
//             </Button>
//             <input
//               ref={fileRef}
//               type="file"
//               accept="application/json,.json"
//               className="hidden"
//               onChange={(e) => {
//                 importData(e.target.files?.[0]);
//                 e.target.value = "";
//               }}
//             />
//           </div>
//           <div className="rounded-2xl border border-danger/30 bg-danger/5 p-4">
//             <p className="text-sm font-medium text-fg">Reset demo data</p>
//             <p className="mt-1 text-xs text-subtle">Restore the original mock catalogue, orders and settings.</p>
//             <Button variant="danger" size="sm" className="mt-4" icon={<RotateCcw className="h-3.5 w-3.5" />} onClick={() => setConfirmReset(true)}>
//               Reset data
//             </Button>
//           </div>
//         </div>
//       </div>
// 
//       <ConfirmDialog
//         open={confirmReset}
//         onClose={() => setConfirmReset(false)}
//         onConfirm={() => {
//           toast.info("Resetting demo data…");
//           resetDemoData();
//         }}
//         confirmLabel="Reset everything"
//         title="Reset all demo data?"
//         description="Products, orders, customers, content and settings will be restored to their defaults. Your sign-in session is kept. This cannot be undone."
//       />
//     </SectionCard>
//   );
// }
