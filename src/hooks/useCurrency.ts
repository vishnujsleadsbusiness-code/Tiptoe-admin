"use client";

import { useCallback } from "react";
import { useSettingsStore } from "@/store/settings";
import { formatCurrency } from "@/utils/format";

/** Returns a currency formatter bound to the store's currency settings (INR by default). */
export function useCurrency() {
  const currency = useSettingsStore((s) => s.settings.currency);
  return useCallback(
    (value: number, opts?: { compact?: boolean; decimals?: number }) => formatCurrency(value, currency, opts),
    [currency],
  );
}
