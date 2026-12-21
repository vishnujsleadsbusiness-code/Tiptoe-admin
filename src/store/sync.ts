import { create } from "zustand";
import { api, errorMessage } from "@/lib/api";
import type { StoreSettings, WebsiteContent } from "@/types";
import type { Entity } from "./createEntityStore";
import {
  useActivityStore,
  useBannerStore,
  useBrandStore,
  useCategoryStore,
  useCouponStore,
  useCustomerStore,
  useExpenseStore,
  useNotificationStore,
  useOrderStore,
  useProductStore,
  useReviewStore,
  useStockHistoryStore,
} from "./entities";
import { SERVER_SETTINGS_SECTIONS, useContentStore, useSettingsStore } from "./settings";

/** Each data set by its API name. */
const STORES = {
  products: useProductStore,
  categories: useCategoryStore,
  brands: useBrandStore,
  orders: useOrderStore,
  expenses: useExpenseStore,
  customers: useCustomerStore,
  coupons: useCouponStore,
  banners: useBannerStore,
  reviews: useReviewStore,
  "stock-history": useStockHistoryStore,
  activities: useActivityStore,
  notifications: useNotificationStore,
} as const;

export type DataSetName = keyof typeof STORES;
export type Changes = Partial<Record<DataSetName, Entity[]>>;

interface Bootstrap {
  database: "firebase" | "mysql";
  collections: Partial<Record<DataSetName, Entity[]>>;
  settings: Partial<StoreSettings> | null;
  content: Partial<WebsiteContent> | null;
}

interface SyncState {
  status: "idle" | "loading" | "ready" | "error";
  error?: string;
  /** Which database the server is using. */
  database?: "firebase" | "mysql";
  loadedAt?: number;
}

export const useSyncStore = create<SyncState>()(() => ({ status: "idle" }));

let inFlight: Promise<void> | null = null;

/**
 * Loads every list, the settings and the website content from the server.
 * `silent` refreshes in the background without showing the loading screen.
 */
export function loadAll(opts: { silent?: boolean } = {}) {
  if (inFlight) return inFlight;
  if (!opts.silent) useSyncStore.setState({ status: "loading", error: undefined });
  inFlight = (async () => {
    try {
      const data = await api<Bootstrap>("GET", "/api/bootstrap");
      for (const [name, store] of Object.entries(STORES)) {
        (store.getState().setAll as (items: Entity[]) => void)(data.collections[name as DataSetName] ?? []);
      }
      if (data.settings) {
        useSettingsStore.getState().hydrate(data.settings);
      } else {
        // First start on a new database: keep the settings already on screen and save them there.
        const local = useSettingsStore.getState().settings;
        await Promise.all(SERVER_SETTINGS_SECTIONS.map((section) => api("PATCH", "/api/settings", { section, value: local[section] }))).catch(() => {});
      }
      useContentStore.getState().hydrate(data.content);
      useSyncStore.setState({ status: "ready", error: undefined, database: data.database, loadedAt: Date.now() });
    } catch (e) {
      if (!opts.silent || useSyncStore.getState().status !== "ready") {
        useSyncStore.setState({ status: "error", error: errorMessage(e) });
      }
    } finally {
      inFlight = null;
    }
  })();
  return inFlight;
}

/** Puts records returned by a server action (POS sale, stock change…) into their lists. */
export function applyChanges(changes: Changes | undefined) {
  if (!changes) return;
  for (const [name, docs] of Object.entries(changes)) {
    const store = STORES[name as DataSetName];
    if (store && docs?.length) (store.getState().upsertMany as (items: Entity[]) => void)(docs);
  }
}

/** Empties every list on screen (after signing out), so the next admin never sees old data. */
export function clearLoadedData() {
  for (const store of Object.values(STORES)) (store.getState().setAll as (items: Entity[]) => void)([]);
  useSyncStore.setState({ status: "idle", loadedAt: undefined });
}
