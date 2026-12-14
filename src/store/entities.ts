import { getSeed } from "@/data/seed";
import type {
  Activity,
  AppNotification,
  Banner,
  Brand,
  Category,
  Coupon,
  Customer,
  Order,
  Product,
  Review,
  StockHistoryEntry,
} from "@/types";
import { createEntityStore } from "./createEntityStore";

export const useProductStore = createEntityStore<Product>("products", () => getSeed().products);
export const useCategoryStore = createEntityStore<Category>("categories", () => getSeed().categories);
export const useBrandStore = createEntityStore<Brand>("brands", () => getSeed().brands);
export const useOrderStore = createEntityStore<Order>("orders", () => getSeed().orders);
export const useCustomerStore = createEntityStore<Customer>("customers", () => getSeed().customers);
export const useCouponStore = createEntityStore<Coupon>("coupons", () => getSeed().coupons);
export const useBannerStore = createEntityStore<Banner>("banners", () => getSeed().banners);
export const useReviewStore = createEntityStore<Review>("reviews", () => getSeed().reviews);
export const useStockHistoryStore = createEntityStore<StockHistoryEntry>(
  "stock-history",
  () => getSeed().stockHistory,
);
export const useActivityStore = createEntityStore<Activity>("activities", () => getSeed().activities);
export const useNotificationStore = createEntityStore<AppNotification>(
  "notifications",
  () => getSeed().notifications,
);
