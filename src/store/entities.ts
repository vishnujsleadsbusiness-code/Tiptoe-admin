// import { getSeed } from "@/data/seed"; // sample data switched off: every list starts empty
import type {
  Activity,
  AppNotification,
  Banner,
  Brand,
  Category,
  Coupon,
  Customer,
  Expense,
  Order,
  Product,
  Review,
  StockHistoryEntry,
} from "@/types";
import { createEntityStore } from "./createEntityStore";

/*
 * The sample (static) data is switched off: the admin starts with no products, categories,
 * brands, orders, customers, coupons, banners, reviews, stock history, activity or notifications.
 * The original seeded versions are kept below, commented out. To bring the sample data back,
 * swap each `() => []` for the commented line under it and remove `clearSampleData()` in ThemeSync.
 */
const empty = () => [];

export const useProductStore = createEntityStore<Product>("products", empty);
// export const useProductStore = createEntityStore<Product>("products", () => getSeed().products);
export const useCategoryStore = createEntityStore<Category>("categories", empty);
// export const useCategoryStore = createEntityStore<Category>("categories", () => getSeed().categories);
export const useBrandStore = createEntityStore<Brand>("brands", empty);
// export const useBrandStore = createEntityStore<Brand>("brands", () => getSeed().brands);
export const useOrderStore = createEntityStore<Order>("orders", empty);
// export const useOrderStore = createEntityStore<Order>("orders", () => getSeed().orders);
export const useExpenseStore = createEntityStore<Expense>("expenses", empty);
export const useCustomerStore = createEntityStore<Customer>("customers", empty);
// export const useCustomerStore = createEntityStore<Customer>("customers", () => getSeed().customers);
export const useCouponStore = createEntityStore<Coupon>("coupons", empty);
// export const useCouponStore = createEntityStore<Coupon>("coupons", () => getSeed().coupons);
export const useBannerStore = createEntityStore<Banner>("banners", empty);
// export const useBannerStore = createEntityStore<Banner>("banners", () => getSeed().banners);
export const useReviewStore = createEntityStore<Review>("reviews", empty);
// export const useReviewStore = createEntityStore<Review>("reviews", () => getSeed().reviews);
export const useStockHistoryStore = createEntityStore<StockHistoryEntry>("stock-history", empty);
// export const useStockHistoryStore = createEntityStore<StockHistoryEntry>(
//   "stock-history",
//   () => getSeed().stockHistory,
// );
export const useActivityStore = createEntityStore<Activity>("activities", empty);
// export const useActivityStore = createEntityStore<Activity>("activities", () => getSeed().activities);
export const useNotificationStore = createEntityStore<AppNotification>("notifications", empty);
// export const useNotificationStore = createEntityStore<AppNotification>(
//   "notifications",
//   () => getSeed().notifications,
// );
