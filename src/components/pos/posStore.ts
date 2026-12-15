import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { STORAGE_PREFIX } from "@/store/createEntityStore";
import { uid } from "@/utils/helpers";
import { type CartDiscount, type CartLine, lineKey, WALK_IN_ID } from "./posUtils";

export interface HeldSale {
  id: string;
  label: string;
  createdAt: string;
  lines: CartLine[];
  customerId: string;
  discount: CartDiscount;
}

interface PosState {
  lines: CartLine[];
  customerId: string;
  discount: CartDiscount;
  held: HeldSale[];
  /** GST % applied to the whole bill (after discount). Defaults to 0%; kept between sales. */
  gstRate: number;
  setGstRate: (rate: number) => void;
  /** Adds units to a line (merging same product/size/colour). */
  addItem: (productId: string, size: string, color: string, quantity?: number) => void;
  setQuantity: (lineId: string, quantity: number) => void;
  removeLine: (lineId: string) => void;
  setCustomer: (id: string) => void;
  setDiscount: (d: CartDiscount) => void;
  clear: () => void;
  hold: (label?: string) => void;
  resume: (id: string) => void;
  dropHeld: (id: string) => void;
}

const EMPTY = { lines: [] as CartLine[], customerId: WALK_IN_ID, discount: { kind: "none" } as CartDiscount };

export const usePosStore = create<PosState>()(
  persist(
    (set, get) => ({
      ...EMPTY,
      held: [],
      gstRate: 0,
      setGstRate: (gstRate) => set({ gstRate }),
      addItem: (productId, size, color, quantity = 1) =>
        set((s) => {
          const id = lineKey(productId, size, color);
          const existing = s.lines.find((l) => l.id === id);
          if (existing) return { lines: s.lines.map((l) => (l.id === id ? { ...l, quantity: l.quantity + quantity } : l)) };
          return { lines: [...s.lines, { id, productId, size, color, quantity }] };
        }),
      setQuantity: (lineId, quantity) =>
        set((s) => ({
          lines: quantity <= 0 ? s.lines.filter((l) => l.id !== lineId) : s.lines.map((l) => (l.id === lineId ? { ...l, quantity } : l)),
        })),
      removeLine: (lineId) => set((s) => ({ lines: s.lines.filter((l) => l.id !== lineId) })),
      setCustomer: (customerId) => set({ customerId }),
      setDiscount: (discount) => set({ discount }),
      clear: () => set({ ...EMPTY }),
      hold: (label) => {
        const s = get();
        if (!s.lines.length) return;
        const sale: HeldSale = {
          id: uid("hold_"),
          label: label?.trim() || `Sale ${s.held.length + 1}`,
          createdAt: new Date().toISOString(),
          lines: s.lines,
          customerId: s.customerId,
          discount: s.discount,
        };
        set({ held: [sale, ...s.held], ...EMPTY });
      },
      resume: (id) => {
        const s = get();
        const sale = s.held.find((h) => h.id === id);
        if (!sale) return;
        // park whatever is on the till now, so nothing is lost
        const parked: HeldSale[] = s.lines.length
          ? [{ id: uid("hold_"), label: `Sale ${s.held.length + 1}`, createdAt: new Date().toISOString(), lines: s.lines, customerId: s.customerId, discount: s.discount }]
          : [];
        set({
          lines: sale.lines,
          customerId: sale.customerId,
          discount: sale.discount,
          held: [...parked, ...s.held.filter((h) => h.id !== id)],
        });
      },
      dropHeld: (id) => set((s) => ({ held: s.held.filter((h) => h.id !== id) })),
    }),
    {
      name: `${STORAGE_PREFIX}pos`,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ lines: s.lines, customerId: s.customerId, discount: s.discount, held: s.held, gstRate: s.gstRate }) as PosState,
    },
  ),
);
