import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { getSeed } from "@/data/seed";
import { api, errorMessage } from "@/lib/api";
import type { StoreSettings, WebsiteContent } from "@/types";
import { STORAGE_PREFIX } from "./prefix";
import { toast } from "./ui";

/** Settings sections saved on the server. The theme is a per-device choice and stays in this browser. */
export const SERVER_SETTINGS_SECTIONS = ["store", "currency", "tax", "shipping", "profile"] as const;

interface SettingsState {
  settings: StoreSettings;
  updateSection: <K extends keyof StoreSettings>(key: K, value: Partial<StoreSettings[K]>) => void;
  /** Applies settings loaded from the server (missing fields keep their defaults; the theme is kept). */
  hydrate: (server: Partial<StoreSettings> | null) => void;
  reset: () => void;
}

function withDefaults(p: Partial<StoreSettings> | null | undefined, base: StoreSettings): StoreSettings {
  return {
    store: { ...base.store, ...p?.store },
    currency: { ...base.currency, ...p?.currency },
    tax: { ...base.tax, ...p?.tax },
    shipping: { ...base.shipping, ...p?.shipping },
    profile: { ...base.profile, ...p?.profile },
    theme: { ...base.theme, ...p?.theme },
  };
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set, get) => ({
      settings: getSeed().settings,
      updateSection: (key, value) => {
        const before = get().settings[key];
        set((s) => ({ settings: { ...s.settings, [key]: { ...s.settings[key], ...value } } }));
        if (key === "theme") return; // saved in this browser only
        api("PATCH", "/api/settings", { section: key, value }).catch((e) => {
          set((s) => ({ settings: { ...s.settings, [key]: before } }));
          toast.error("Couldn't save the settings", errorMessage(e));
        });
      },
      hydrate: (server) => {
        const theme = get().settings.theme;
        set({ settings: { ...withDefaults(server, getSeed().settings), theme } });
      },
      reset: () => set({ settings: getSeed().settings }),
    }),
    {
      name: `${STORAGE_PREFIX}settings`,
      storage: createJSONStorage(() => localStorage),
      // Only the theme is kept in the browser now; everything else comes from the server.
      partialize: (s) => ({ settings: { theme: s.settings.theme } }) as unknown as SettingsState,
      // partialize: (s) => ({ settings: s.settings }) as SettingsState, // before: all settings in the browser
      merge: (persisted, current) => {
        const p = (persisted as Partial<SettingsState>)?.settings;
        if (!p) return current;
        return { ...current, settings: withDefaults(p, current.settings) };
      },
    },
  ),
);

interface ContentState {
  content: WebsiteContent;
  updateSection: <K extends keyof WebsiteContent>(key: K, value: WebsiteContent[K]) => void;
  /** Applies website content loaded from the server. */
  hydrate: (server: Partial<WebsiteContent> | null) => void;
  reset: () => void;
}

/** Website content (hero, promos, footer…), loaded from and saved to the server. */
export const useContentStore = create<ContentState>()((set, get) => ({
  content: getSeed().content,
  updateSection: (key, value) => {
    const before = get().content[key];
    set((s) => ({ content: { ...s.content, [key]: value } }));
    api("PATCH", "/api/content", { section: key, value }).catch((e) => {
      set((s) => ({ content: { ...s.content, [key]: before } }));
      toast.error("Couldn't save the content", errorMessage(e));
    });
  },
  hydrate: (server) => set({ content: { ...getSeed().content, ...(server ?? {}) } }),
  reset: () => set({ content: getSeed().content }),
}));

// ------------------------------------------------------------------
// Previous version (everything kept in this browser's LocalStorage), kept for reference.
// ------------------------------------------------------------------
// import { create } from "zustand";
// import { createJSONStorage, persist } from "zustand/middleware";
// import { getSeed } from "@/data/seed";
// import type { StoreSettings, WebsiteContent } from "@/types";
// import { STORAGE_PREFIX } from "./createEntityStore";
// 
// interface SettingsState {
//   settings: StoreSettings;
//   updateSection: <K extends keyof StoreSettings>(key: K, value: Partial<StoreSettings[K]>) => void;
//   reset: () => void;
// }
// 
// export const useSettingsStore = create<SettingsState>()(
//   persist(
//     (set) => ({
//       settings: getSeed().settings,
//       updateSection: (key, value) =>
//         set((s) => ({ settings: { ...s.settings, [key]: { ...s.settings[key], ...value } } })),
//       reset: () => set({ settings: getSeed().settings }),
//     }),
//     {
//       name: `${STORAGE_PREFIX}settings`,
//       storage: createJSONStorage(() => localStorage),
//       partialize: (s) => ({ settings: s.settings }) as SettingsState,
//       merge: (persisted, current) => {
//         const p = (persisted as Partial<SettingsState>)?.settings;
//         if (!p) return current;
//         const base = current.settings;
//         return {
//           ...current,
//           settings: {
//             store: { ...base.store, ...p.store },
//             currency: { ...base.currency, ...p.currency },
//             tax: { ...base.tax, ...p.tax },
//             shipping: { ...base.shipping, ...p.shipping },
//             profile: { ...base.profile, ...p.profile },
//             theme: { ...base.theme, ...p.theme },
//           },
//         };
//       },
//     },
//   ),
// );
// 
// interface ContentState {
//   content: WebsiteContent;
//   updateSection: <K extends keyof WebsiteContent>(key: K, value: WebsiteContent[K]) => void;
//   reset: () => void;
// }
// 
// export const useContentStore = create<ContentState>()(
//   persist(
//     (set) => ({
//       content: getSeed().content,
//       updateSection: (key, value) => set((s) => ({ content: { ...s.content, [key]: value } })),
//       reset: () => set({ content: getSeed().content }),
//     }),
//     {
//       name: `${STORAGE_PREFIX}content`,
//       storage: createJSONStorage(() => localStorage),
//       partialize: (s) => ({ content: s.content }) as ContentState,
//     },
//   ),
// );
