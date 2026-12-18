import { create } from "zustand";
import { api, errorMessage } from "@/lib/api";
import { STORAGE_PREFIX } from "./prefix";
import { toast } from "./ui";

export { STORAGE_PREFIX };

export interface Entity {
  id: string;
}

export interface EntityState<T extends Entity> {
  items: T[];
  add: (item: T) => void;
  update: (id: string, patch: Partial<T>) => void;
  remove: (id: string) => void;
  removeMany: (ids: string[]) => void;
  /** Replaces the list on screen only (no save). Used when data arrives from the server. */
  setAll: (items: T[]) => void;
  /** Puts records the server sent back into the list (new ones first, changed ones in place). No save. */
  upsertMany: (items: T[]) => void;
  getById: (id: string) => T | undefined;
  reset: () => void;
}

/** Shown when the server refuses or cannot be reached; the change on screen is undone. */
function saveFailed(e: unknown, undo: () => void) {
  undo();
  toast.error("Couldn't save the change", errorMessage(e));
}

/**
 * Generic CRUD store backed by the TIPTOE API. The screen updates at once, the change is sent to
 * the server (Firestore or MySQL), and it is undone with an error message if the save fails.
 * The list itself is loaded from the server when the admin panel opens (see store/sync.ts).
 *
 * `key` is also the API data set name: /api/data/<key>.
 */
export function createEntityStore<T extends Entity>(key: string, seed: () => T[]) {
  const base = `/api/data/${encodeURIComponent(key)}`;
  return create<EntityState<T>>()((set, get) => ({
    items: seed(),

    add: (item) => {
      set((s) => ({ items: [item, ...s.items.filter((it) => it.id !== item.id)] }));
      api("POST", base, item).catch((e) =>
        saveFailed(e, () => set((s) => ({ items: s.items.filter((it) => it.id !== item.id) }))),
      );
    },

    update: (id, patch) => {
      const before = get().items.find((it) => it.id === id);
      if (!before) return;
      set((s) => ({
        items: s.items.map((it) =>
          it.id === id ? { ...it, ...patch, ...("updatedAt" in it ? { updatedAt: new Date().toISOString() } : {}) } : it,
        ),
      }));
      // Fields set to undefined are cleared on the server too.
      const changed: Record<string, unknown> = {};
      const unset: string[] = [];
      for (const [k, v] of Object.entries(patch)) {
        if (v === undefined) unset.push(k);
        else changed[k] = v;
      }
      api("PATCH", `${base}/${encodeURIComponent(id)}`, { set: changed, unset }).catch((e) =>
        saveFailed(e, () => set((s) => ({ items: s.items.map((it) => (it.id === id ? before : it)) }))),
      );
    },

    remove: (id) => {
      const items = get().items;
      const index = items.findIndex((it) => it.id === id);
      if (index < 0) return;
      const removed = items[index];
      set((s) => ({ items: s.items.filter((it) => it.id !== id) }));
      api("DELETE", `${base}/${encodeURIComponent(id)}`).catch((e) =>
        saveFailed(e, () =>
          set((s) => {
            const next = [...s.items];
            next.splice(Math.min(index, next.length), 0, removed);
            return { items: next };
          }),
        ),
      );
    },

    removeMany: (ids) => {
      if (!ids.length) return;
      const removed = get().items.filter((it) => ids.includes(it.id));
      set((s) => ({ items: s.items.filter((it) => !ids.includes(it.id)) }));
      api("POST", `${base}/delete-many`, { ids }).catch((e) => saveFailed(e, () => set((s) => ({ items: [...removed, ...s.items] }))));
    },

    setAll: (items) => set({ items }),

    upsertMany: (incoming) => {
      if (!incoming.length) return;
      set((s) => {
        const byId = new Map(incoming.map((it) => [it.id, it]));
        const items = s.items.map((it) => byId.get(it.id) ?? it);
        const known = new Set(s.items.map((it) => it.id));
        const fresh = incoming.filter((it) => !known.has(it.id));
        return { items: [...fresh, ...items] };
      });
    },

    getById: (id) => get().items.find((it) => it.id === id),
    reset: () => set({ items: seed() }),
  }));
}

// ------------------------------------------------------------------
// Previous version (data kept in this browser's LocalStorage), kept for reference.
// ------------------------------------------------------------------
// import { create } from "zustand";
// import { createJSONStorage, persist } from "zustand/middleware";
// 
// export interface Entity {
//   id: string;
// }
// 
// export interface EntityState<T extends Entity> {
//   items: T[];
//   add: (item: T) => void;
//   update: (id: string, patch: Partial<T>) => void;
//   remove: (id: string) => void;
//   removeMany: (ids: string[]) => void;
//   setAll: (items: T[]) => void;
//   getById: (id: string) => T | undefined;
//   reset: () => void;
// }
// 
// export const STORAGE_PREFIX = "tiptoe:";
// 
// /**
//  * Generic persisted CRUD store. Every mutation is written to LocalStorage
//  * under `tiptoe:<key>` so changes survive page refreshes.
//  */
// export function createEntityStore<T extends Entity>(key: string, seed: () => T[]) {
//   return create<EntityState<T>>()(
//     persist(
//       (set, get) => ({
//         items: seed(),
//         add: (item) => set((s) => ({ items: [item, ...s.items] })),
//         update: (id, patch) =>
//           set((s) => ({
//             items: s.items.map((it) =>
//               it.id === id ? { ...it, ...patch, ...("updatedAt" in it ? { updatedAt: new Date().toISOString() } : {}) } : it,
//             ),
//           })),
//         remove: (id) => set((s) => ({ items: s.items.filter((it) => it.id !== id) })),
//         removeMany: (ids) => set((s) => ({ items: s.items.filter((it) => !ids.includes(it.id)) })),
//         setAll: (items) => set({ items }),
//         getById: (id) => get().items.find((it) => it.id === id),
//         reset: () => set({ items: seed() }),
//       }),
//       {
//         name: `${STORAGE_PREFIX}${key}`,
//         version: 1,
//         storage: createJSONStorage(() => localStorage),
//         partialize: (s) => ({ items: s.items }) as EntityState<T>,
//       },
//     ),
//   );
// }
