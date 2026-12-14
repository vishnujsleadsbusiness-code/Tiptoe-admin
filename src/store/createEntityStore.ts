import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export interface Entity {
  id: string;
}

export interface EntityState<T extends Entity> {
  items: T[];
  add: (item: T) => void;
  update: (id: string, patch: Partial<T>) => void;
  remove: (id: string) => void;
  removeMany: (ids: string[]) => void;
  setAll: (items: T[]) => void;
  getById: (id: string) => T | undefined;
  reset: () => void;
}

export const STORAGE_PREFIX = "tiptoe:";

/**
 * Generic persisted CRUD store. Every mutation is written to LocalStorage
 * under `tiptoe:<key>` so changes survive page refreshes.
 */
export function createEntityStore<T extends Entity>(key: string, seed: () => T[]) {
  return create<EntityState<T>>()(
    persist(
      (set, get) => ({
        items: seed(),
        add: (item) => set((s) => ({ items: [item, ...s.items] })),
        update: (id, patch) =>
          set((s) => ({
            items: s.items.map((it) =>
              it.id === id ? { ...it, ...patch, ...("updatedAt" in it ? { updatedAt: new Date().toISOString() } : {}) } : it,
            ),
          })),
        remove: (id) => set((s) => ({ items: s.items.filter((it) => it.id !== id) })),
        removeMany: (ids) => set((s) => ({ items: s.items.filter((it) => !ids.includes(it.id)) })),
        setAll: (items) => set({ items }),
        getById: (id) => get().items.find((it) => it.id === id),
        reset: () => set({ items: seed() }),
      }),
      {
        name: `${STORAGE_PREFIX}${key}`,
        version: 1,
        storage: createJSONStorage(() => localStorage),
        partialize: (s) => ({ items: s.items }) as EntityState<T>,
      },
    ),
  );
}
