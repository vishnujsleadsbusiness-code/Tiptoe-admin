import {
  Award,
  // Barcode, // phase 1: menu item hidden
  // Boxes, // phase 1: menu item hidden
  ChartColumn,
  // FileText, // phase 1: menu item hidden
  // GalleryHorizontalEnd, // phase 1: menu item hidden
  LayoutDashboard,
  type LucideIcon,
  // MessageSquareText, // phase 1: menu item hidden
  Package,
  ReceiptText,
  ScanBarcode,
  // Settings, // phase 1: menu item hidden
  // ShoppingBag, // phase 1: menu item hidden
  Tags,
  // TicketPercent, // phase 1: menu item hidden
  Users,
  Wallet,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  group: "Overview" | "Catalog" | "Sales" | "Marketing" | "Insights" | "System";
}

/*
 * Phase 1: modules not needed yet are commented out of the menu (their pages and code are kept).
 * To bring one back, uncomment its line here.
 */
export const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, group: "Overview" },
  { label: "Products", href: "/products", icon: Package, group: "Catalog" },
  { label: "Categories", href: "/categories", icon: Tags, group: "Catalog" },
  { label: "Brands", href: "/brands", icon: Award, group: "Catalog" },
  // { label: "Inventory", href: "/inventory", icon: Boxes, group: "Catalog" },
  // { label: "Barcodes", href: "/barcodes", icon: Barcode, group: "Catalog" },
  { label: "POS / New Sale", href: "/pos", icon: ScanBarcode, group: "Sales" },
  // { label: "Online Orders", href: "/orders", icon: ShoppingBag, group: "Sales" },
  { label: "POS Orders", href: "/pos-orders", icon: ReceiptText, group: "Sales" },
  { label: "Expenses", href: "/expenses", icon: Wallet, group: "Sales" },
  { label: "Customers", href: "/customers", icon: Users, group: "Sales" },
  // { label: "Coupons", href: "/coupons", icon: TicketPercent, group: "Marketing" },
  // { label: "Banners", href: "/banners", icon: GalleryHorizontalEnd, group: "Marketing" },
  // { label: "Reviews", href: "/reviews", icon: MessageSquareText, group: "Marketing" },
  { label: "Reports", href: "/reports", icon: ChartColumn, group: "Insights" },
  // { label: "Website Content", href: "/content", icon: FileText, group: "Insights" },
  // { label: "Settings", href: "/settings", icon: Settings, group: "System" },
];

export const NAV_GROUPS = ["Overview", "Catalog", "Sales", "Marketing", "Insights", "System"] as const;

const SEGMENT_LABELS: Record<string, string> = {
  dashboard: "Dashboard",
  products: "Products",
  categories: "Categories",
  brands: "Brands",
  inventory: "Inventory",
  barcodes: "Barcodes & Labels",
  pos: "Point of Sale",
  orders: "Online Orders",
  "pos-orders": "POS Orders",
  expenses: "Expenses",
  customers: "Customers",
  coupons: "Coupons",
  banners: "Banners",
  reviews: "Reviews",
  reports: "Reports",
  content: "Website Content",
  settings: "Settings",
  new: "Add New",
  edit: "Edit",
};

export function segmentLabel(segment: string) {
  return SEGMENT_LABELS[segment] ?? decodeURIComponent(segment);
}
