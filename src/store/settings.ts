import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { getSeed } from "@/data/seed";
import type { StoreSettings, WebsiteContent } from "@/types";
import { STORAGE_PREFIX } from "./createEntityStore";

interface SettingsState {
  settings: StoreSettings;
  updateSection: <K extends keyof StoreSettings>(key: K, value: Partial<StoreSettings[K]>) => void;
  reset: () => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      settings: getSeed().settings,
      updateSection: (key, value) =>
        set((s) => ({ settings: { ...s.settings, [key]: { ...s.settings[key], ...value } } })),
      reset: () => set({ settings: getSeed().settings }),
    }),
    {
      name: `${STORAGE_PREFIX}settings`,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ settings: s.settings }) as SettingsState,
      merge: (persisted, current) => {
        const p = (persisted as Partial<SettingsState>)?.settings;
        if (!p) return current;
        const base = current.settings;
        return {
          ...current,
          settings: {
            store: { ...base.store, ...p.store },
            currency: { ...base.currency, ...p.currency },
            tax: { ...base.tax, ...p.tax },
            shipping: { ...base.shipping, ...p.shipping },
            profile: { ...base.profile, ...p.profile },
            theme: { ...base.theme, ...p.theme },
          },
        };
      },
    },
  ),
);

interface ContentState {
  content: WebsiteContent;
  updateSection: <K extends keyof WebsiteContent>(key: K, value: WebsiteContent[K]) => void;
  reset: () => void;
}

export const useContentStore = create<ContentState>()(
  persist(
    (set) => ({
      content: getSeed().content,
      updateSection: (key, value) => set((s) => ({ content: { ...s.content, [key]: value } })),
      reset: () => set({ content: getSeed().content }),
    }),
    {
      name: `${STORAGE_PREFIX}content`,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ content: s.content }) as ContentState,
    },
  ),
);
