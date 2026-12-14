import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { LabelFields, PrinterTuning } from "@/lib/labelPrinter";
import { STORAGE_PREFIX } from "./createEntityStore";

/** "variant" encodes SKU + size (scans add that exact size at the POS); "sku" encodes the product SKU only. */
export type BarcodeContent = "variant" | "sku";
/** "dialog" prints through the browser/Windows print dialog; "direct" sends raw commands to a connected label printer. */
export type PrintMode = "dialog" | "direct";

export interface LabelSettings {
  templateId: string;
  content: BarcodeContent;
  fields: LabelFields;
  mode: PrintMode;
  tuning: PrinterTuning;
  baudRate: number;
}

const DEFAULTS: LabelSettings = {
  templateId: "50x25",
  content: "variant",
  fields: { name: true, brand: true, size: true, price: true, mrp: true, codeText: true },
  mode: "dialog",
  tuning: { language: "tspl", dpi: 203, gap: 2, density: 8, speed: 4 },
  baudRate: 9600,
};

interface LabelSettingsState extends LabelSettings {
  set: (patch: Partial<LabelSettings>) => void;
  setFields: (patch: Partial<LabelFields>) => void;
  setTuning: (patch: Partial<PrinterTuning>) => void;
  reset: () => void;
}

export const useLabelSettings = create<LabelSettingsState>()(
  persist(
    (set) => ({
      ...DEFAULTS,
      set: (patch) => set(patch),
      setFields: (patch) => set((s) => ({ fields: { ...s.fields, ...patch } })),
      setTuning: (patch) => set((s) => ({ tuning: { ...s.tuning, ...patch } })),
      reset: () => set(DEFAULTS),
    }),
    {
      name: `${STORAGE_PREFIX}labels`,
      storage: createJSONStorage(() => localStorage),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<LabelSettings>;
        return { ...current, ...p, fields: { ...current.fields, ...p.fields }, tuning: { ...current.tuning, ...p.tuning } };
      },
    },
  ),
);
