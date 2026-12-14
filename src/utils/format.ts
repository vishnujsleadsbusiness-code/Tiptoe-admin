import type { StoreSettings } from "@/types";

type CurrencySettings = StoreSettings["currency"];

export const DEFAULT_CURRENCY: CurrencySettings = {
  code: "INR",
  symbol: "₹",
  locale: "en-IN",
  decimals: 0,
  position: "before",
};

export function formatCurrency(
  value: number,
  currency: CurrencySettings = DEFAULT_CURRENCY,
  opts: { compact?: boolean; decimals?: number } = {},
) {
  const safe = Number.isFinite(value) ? value : 0;
  const decimals = opts.decimals ?? currency.decimals;
  let num: string;
  if (opts.compact && Math.abs(safe) >= 1000) {
    num = compactIndian(safe);
  } else {
    num = safe.toLocaleString(currency.locale || "en-IN", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
  }
  return currency.position === "after" ? `${num} ${currency.symbol}` : `${currency.symbol}${num}`;
}

/** Indian compact notation: 1.2K, 3.4L, 1.1Cr */
export function compactIndian(value: number) {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 1e7) return `${sign}${trim(abs / 1e7)}Cr`;
  if (abs >= 1e5) return `${sign}${trim(abs / 1e5)}L`;
  if (abs >= 1e3) return `${sign}${trim(abs / 1e3)}K`;
  return `${sign}${Math.round(abs)}`;
}

function trim(n: number) {
  return n.toFixed(n >= 100 ? 0 : 1).replace(/\.0$/, "");
}

export function formatNumber(value: number) {
  return (Number.isFinite(value) ? value : 0).toLocaleString("en-IN");
}

export function formatPercent(value: number, digits = 1) {
  return `${value >= 0 ? "" : "-"}${Math.abs(value).toFixed(digits)}%`;
}

export function formatDate(iso: string | Date, withTime = false) {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

export function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
}

export function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const s = Math.floor(diff / 1000);
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  const mo = Math.floor(d / 30);
  if (mo < 12) return `${mo}mo ago`;
  return `${Math.floor(mo / 12)}y ago`;
}

export function toDateInput(iso: string | Date) {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}
