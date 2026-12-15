import { bannerToken, logoToken, shoeToken, type ShoeVariant } from "@/lib/art";
import type {
  Activity,
  AppNotification,
  Banner,
  Brand,
  Category,
  ColorOption,
  Coupon,
  Customer,
  Gender,
  Order,
  OrderItem,
  OrderStatus,
  OrderTimelineEntry,
  PaymentMethod,
  PaymentStatus,
  Product,
  Review,
  StockHistoryEntry,
  StoreSettings,
  WebsiteContent,
} from "@/types";
import { seededRandom, slugify } from "@/utils/helpers";
import {
  COLOR_OPTIONS,
  FIRST_NAMES_F,
  FIRST_NAMES_M,
  INDIAN_LOCATIONS,
  KIDS_SIZE_OPTIONS,
  LAST_NAMES,
  SIZE_OPTIONS,
  STREETS,
} from "./constants";

const DAY = 86_400_000;
const rand = seededRandom(20261214);
const pick = <T,>(arr: readonly T[]) => arr[Math.floor(rand() * arr.length)];
const int = (min: number, max: number) => Math.floor(rand() * (max - min + 1)) + min;
const chance = (p: number) => rand() < p;
const daysAgo = (d: number, base = Date.now()) => new Date(base - d * DAY - int(0, 20) * 3_600_000).toISOString();
const pickMany = <T,>(arr: readonly T[], n: number) => {
  const copy = [...arr];
  const out: T[] = [];
  while (out.length < n && copy.length) out.push(copy.splice(Math.floor(rand() * copy.length), 1)[0]);
  return out;
};

/* ---------------- Categories ---------------- */

const CATEGORY_DEFS: { name: string; desc: string; palette: number; variant: ShoeVariant }[] = [
  { name: "Men", desc: "Performance and lifestyle footwear crafted for men.", palette: 9, variant: "low" },
  { name: "Women", desc: "Elevated silhouettes and everyday comfort for women.", palette: 7, variant: "runner" },
  { name: "Kids", desc: "Durable, playful shoes built for growing feet.", palette: 4, variant: "kids" },
  { name: "Running Shoes", desc: "Responsive cushioning engineered for every mile.", palette: 0, variant: "runner" },
  { name: "Sneakers", desc: "Street-ready classics and modern icons.", palette: 1, variant: "low" },
  { name: "Basketball Shoes", desc: "Court-dominating support, traction and lockdown.", palette: 2, variant: "high" },
  { name: "Casual Shoes", desc: "Easygoing styles for off-duty days.", palette: 10, variant: "low" },
  { name: "Formal Shoes", desc: "Refined leather footwear for the boardroom and beyond.", palette: 8, variant: "formal" },
  { name: "Sports Shoes", desc: "Multi-sport trainers for gym, field and track.", palette: 3, variant: "runner" },
];

export function seedCategories(): Category[] {
  return CATEGORY_DEFS.map((c, i) => ({
    id: `cat_${i + 1}`,
    name: c.name,
    slug: slugify(c.name),
    description: c.desc,
    image: shoeToken(c.palette, c.variant, 0, i),
    active: true,
    createdAt: daysAgo(400 - i * 3),
  }));
}

/* ---------------- Brands (fictional) ---------------- */

const BRAND_DEFS = [
  { name: "Stride Lab", country: "India", desc: "Lab-tested running technology for everyday athletes." },
  { name: "AeroWave", country: "Japan", desc: "Featherlight foams and aerodynamic uppers." },
  { name: "Kicklore", country: "USA", desc: "Heritage sneakers reimagined for the culture." },
  { name: "Urban Tread", country: "India", desc: "City-first footwear with all-day comfort." },
  { name: "Velocita", country: "Italy", desc: "Italian speed meets premium craftsmanship." },
  { name: "Northpeak", country: "Canada", desc: "Rugged outdoor and trail-ready performance." },
  { name: "Courtline", country: "USA", desc: "Basketball footwear built for the hardwood." },
  { name: "Lumen Athletics", country: "Germany", desc: "Precision-engineered training shoes." },
  { name: "Oxford & Row", country: "UK", desc: "Handcrafted leather formals since 1962." },
  { name: "Tiny Steps", country: "India", desc: "Fun, flexible footwear made for kids." },
];

export function seedBrands(): Brand[] {
  return BRAND_DEFS.map((b, i) => ({
    id: `brand_${i + 1}`,
    name: b.name,
    slug: slugify(b.name),
    logo: logoToken(b.name, i),
    description: b.desc,
    country: b.country,
    website: `https://www.${slugify(b.name).replace(/-/g, "")}.example`,
    active: i !== 5,
    createdAt: daysAgo(420 - i * 5),
  }));
}

/* ---------------- Products ---------------- */

interface ProductDef {
  name: string;
  brand: number;
  category: number;
  variant: ShoeVariant;
  gender: Gender;
  type: string;
  material: string;
  price: number;
  palette: number;
}

const PRODUCT_DEFS: ProductDef[] = [
  { name: "Pulse Runner 4", brand: 0, category: 3, variant: "runner", gender: "Men", type: "Running", material: "Engineered Mesh", price: 8999, palette: 0 },
  { name: "Glide Max Elite", brand: 1, category: 3, variant: "runner", gender: "Unisex", type: "Running", material: "Flyknit Textile", price: 14999, palette: 4 },
  { name: "Heritage Court 82", brand: 2, category: 4, variant: "low", gender: "Unisex", type: "Sneaker", material: "Full-Grain Leather", price: 7499, palette: 1 },
  { name: "Metro Walk Comfort", brand: 3, category: 6, variant: "low", gender: "Men", type: "Walking", material: "Synthetic Leather", price: 3999, palette: 10 },
  { name: "Velocita Sprint SL", brand: 4, category: 3, variant: "runner", gender: "Women", type: "Running", material: "Engineered Mesh", price: 12499, palette: 7 },
  { name: "Summit Trail GTX", brand: 5, category: 8, variant: "runner", gender: "Men", type: "Training", material: "Recycled Polyester", price: 10999, palette: 9 },
  { name: "Skyrise Pro Hoops", brand: 6, category: 5, variant: "high", gender: "Men", type: "Basketball", material: "Synthetic Leather", price: 13999, palette: 2 },
  { name: "Lumen Trainer X", brand: 7, category: 8, variant: "low", gender: "Unisex", type: "Training", material: "Engineered Mesh", price: 9499, palette: 3 },
  { name: "Mayfair Oxford", brand: 8, category: 7, variant: "formal", gender: "Men", type: "Formal", material: "Full-Grain Leather", price: 11999, palette: 8 },
  { name: "Bounce Buddy", brand: 9, category: 2, variant: "kids", gender: "Kids", type: "Casual", material: "Canvas", price: 2499, palette: 4 },
  { name: "Nightfall Low", brand: 2, category: 4, variant: "low", gender: "Men", type: "Sneaker", material: "Suede", price: 8499, palette: 11 },
  { name: "Aero Float 2", brand: 1, category: 1, variant: "runner", gender: "Women", type: "Running", material: "Flyknit Textile", price: 10499, palette: 7 },
  { name: "Street Classic Canvas", brand: 3, category: 6, variant: "low", gender: "Unisex", type: "Casual", material: "Canvas", price: 2999, palette: 10 },
  { name: "Dunk Rise Mid", brand: 6, category: 5, variant: "high", gender: "Unisex", type: "Basketball", material: "Full-Grain Leather", price: 11499, palette: 9 },
  { name: "Volt Racer Carbon", brand: 0, category: 3, variant: "runner", gender: "Unisex", type: "Running", material: "Engineered Mesh", price: 18999, palette: 0 },
  { name: "Kensington Derby", brand: 8, category: 7, variant: "formal", gender: "Men", type: "Formal", material: "Patent Leather", price: 9999, palette: 11 },
  { name: "Petal Slip-On", brand: 3, category: 1, variant: "low", gender: "Women", type: "Slip-On", material: "Recycled Polyester", price: 3499, palette: 7 },
  { name: "Arena Flex", brand: 7, category: 8, variant: "runner", gender: "Women", type: "Training", material: "Engineered Mesh", price: 7999, palette: 3 },
  { name: "Little Racer LED", brand: 9, category: 2, variant: "kids", gender: "Kids", type: "Sneaker", material: "Synthetic Leather", price: 2999, palette: 2 },
  { name: "Retro Jogger 90", brand: 2, category: 4, variant: "runner", gender: "Unisex", type: "Sneaker", material: "Suede", price: 6999, palette: 5 },
  { name: "Ridge Hiker Mid", brand: 5, category: 0, variant: "high", gender: "Men", type: "Boot", material: "Full-Grain Leather", price: 12999, palette: 8 },
  { name: "Milano Loafer", brand: 4, category: 7, variant: "formal", gender: "Men", type: "Formal", material: "Suede", price: 10499, palette: 5 },
  { name: "Cloudstep Daily", brand: 0, category: 6, variant: "low", gender: "Women", type: "Walking", material: "Engineered Mesh", price: 5499, palette: 1 },
  { name: "Phantom Guard", brand: 6, category: 5, variant: "high", gender: "Men", type: "Basketball", material: "Synthetic Leather", price: 15999, palette: 11 },
  { name: "Tempo Pace 3", brand: 1, category: 3, variant: "runner", gender: "Men", type: "Running", material: "Engineered Mesh", price: 7999, palette: 9 },
  { name: "Sunset Court Low", brand: 2, category: 1, variant: "low", gender: "Women", type: "Sneaker", material: "Full-Grain Leather", price: 6499, palette: 5 },
  { name: "Playground Velcro", brand: 9, category: 2, variant: "kids", gender: "Kids", type: "Casual", material: "Canvas", price: 1999, palette: 3 },
  { name: "Lumen Lift Pro", brand: 7, category: 0, variant: "low", gender: "Men", type: "Training", material: "Synthetic Leather", price: 8999, palette: 6 },
  { name: "Obsidian Runner", brand: 4, category: 3, variant: "runner", gender: "Unisex", type: "Running", material: "Flyknit Textile", price: 13499, palette: 6 },
  { name: "Weekend Suede Low", brand: 3, category: 6, variant: "low", gender: "Men", type: "Casual", material: "Suede", price: 4499, palette: 8 },
  { name: "Grace Ballet Flat", brand: 8, category: 1, variant: "formal", gender: "Women", type: "Formal", material: "Patent Leather", price: 5999, palette: 7 },
  { name: "Storm Trail Kids", brand: 5, category: 2, variant: "kids", gender: "Kids", type: "Training", material: "Recycled Polyester", price: 3299, palette: 9 },
];

const COLOR_BY_PALETTE: Record<number, string[]> = {
  0: ["Volt", "Black"],
  1: ["White", "Navy"],
  2: ["Red", "White"],
  3: ["Purple", "Black"],
  4: ["Teal", "White"],
  5: ["Orange", "Tan"],
  6: ["Black", "Grey"],
  7: ["Pink", "White"],
  8: ["Brown", "Tan"],
  9: ["Navy", "Orange"],
  10: ["White", "Grey"],
  11: ["Black", "Red"],
};

function colorsFor(palette: number): ColorOption[] {
  const names = COLOR_BY_PALETTE[palette] ?? ["Black", "White"];
  const extra = chance(0.5) ? [pick(["Grey", "White", "Black"])] : [];
  return Array.from(new Set([...names, ...extra])).map(
    (n) => COLOR_OPTIONS.find((c) => c.name === n) ?? COLOR_OPTIONS[0],
  );
}

/** Position of a product within its silhouette group, so each product gets its own photo. */
/** Demo original (purchase) price: 50–62% of the sale price, rounded to ₹10. Deterministic per product. */
export function seedCostPrice(price: number, index: number) {
  const ratio = 0.5 + ((index * 7) % 13) / 100;
  return Math.max(10, Math.round((price * ratio) / 10) * 10);
}

function photoSeed(index: number, variant: ShoeVariant) {
  return PRODUCT_DEFS.slice(0, index).filter((d) => d.variant === variant).length;
}

/** Photo tokens for the seeded product at `index` (used to upgrade data saved before per-product photos). */
export function seedProductPhotos(index: number) {
  const d = PRODUCT_DEFS[index];
  if (!d) return null;
  const seed = photoSeed(index, d.variant);
  return {
    palette: d.palette,
    variant: d.variant,
    images: [0, 1, 2].map((v) => shoeToken(d.palette, d.variant, v, seed)),
    thumbnail: shoeToken(d.palette, d.variant, 0, seed),
  };
}

export function seedCategoryPhoto(index: number) {
  const c = CATEGORY_DEFS[index];
  return c ? { palette: c.palette, variant: c.variant, image: shoeToken(c.palette, c.variant, 0, index) } : null;
}

export function seedProducts(): Product[] {
  return PRODUCT_DEFS.map((d, i) => {
    const kids = d.gender === "Kids";
    const allSizes = kids ? KIDS_SIZE_OPTIONS : SIZE_OPTIONS;
    const sizes = d.gender === "Women" ? allSizes.slice(0, 6) : kids ? allSizes : allSizes.slice(2);
    const lowStock = i % 7 === 3;
    const outStock = i % 11 === 5;
    const sizeStock: Record<string, number> = {};
    sizes.forEach((s) => {
      sizeStock[s] = outStock ? 0 : lowStock ? int(0, 2) : int(4, 28);
    });
    const stock = Object.values(sizeStock).reduce((a, b) => a + b, 0);
    const colors = colorsFor(d.palette);
    const colorStock: Record<string, number> = {};
    let remaining = stock;
    colors.forEach((c, idx) => {
      const share = idx === colors.length - 1 ? remaining : Math.round(stock / colors.length);
      colorStock[c.name] = Math.max(0, share);
      remaining -= colorStock[c.name];
    });
    const hasDiscount = chance(0.45);
    const discountPrice = hasDiscount ? Math.round((d.price * (1 - int(10, 30) / 100)) / 10) * 10 - 1 : null;
    const brand = BRAND_DEFS[d.brand];
    const created = daysAgo(int(5, 360));
    return {
      id: `prd_${i + 1}`,
      name: d.name,
      slug: slugify(`${brand.name} ${d.name}`),
      sku: `SV-${brand.name.slice(0, 3).toUpperCase()}-${String(1001 + i)}`,
      brandId: `brand_${d.brand + 1}`,
      categoryId: `cat_${d.category + 1}`,
      description: `The ${brand.name} ${d.name} pairs ${d.material.toLowerCase()} construction with a cushioned, responsive midsole. Designed for ${d.type.toLowerCase()} with a secure fit, breathable comfort and a premium finish that transitions effortlessly from performance to lifestyle.`,
      price: d.price,
      discountPrice,
      costPrice: seedCostPrice(d.price, i),
      taxPercent: d.price > 1000 ? 18 : 12,
      images: [0, 1, 2].map((v) => shoeToken(d.palette, d.variant, v, photoSeed(i, d.variant))),
      thumbnail: shoeToken(d.palette, d.variant, 0, photoSeed(i, d.variant)),
      model3d: null,
      sizes,
      colors,
      sizeStock,
      colorStock,
      stock,
      lowStockThreshold: 10,
      material: d.material,
      gender: d.gender,
      shoeType: d.type,
      status: "published", // phase 1: drafts removed (was i === 30 ? "draft" : "published")
      active: i !== 27,
      featured: i % 5 === 0,
      newArrival: i % 4 === 1,
      bestSeller: [0, 2, 6, 14, 19, 23].includes(i),
      sold: int(20, 420),
      rating: Math.round((3.6 + rand() * 1.4) * 10) / 10,
      createdAt: created,
      updatedAt: created,
    };
  });
}

/* ---------------- Customers ---------------- */

export function seedCustomers(): Customer[] {
  const used = new Set<string>();
  return Array.from({ length: 48 }, (_, i) => {
    const female = i % 2 === 1;
    let name = "";
    do {
      name = `${pick(female ? FIRST_NAMES_F : FIRST_NAMES_M)} ${pick(LAST_NAMES)}`;
    } while (used.has(name));
    used.add(name);
    const loc = pick(INDIAN_LOCATIONS);
    const [first, last] = name.toLowerCase().split(" ");
    return {
      id: `cus_${i + 1}`,
      name,
      email: `${first}.${last}${i % 3 === 0 ? int(1, 99) : ""}@example.com`,
      phone: `+91 ${int(70000, 99999)} ${int(10000, 99999)}`,
      gender: female ? "Female" : "Male",
      address: {
        line1: `${int(1, 240)}, ${pick(STREETS)}`,
        line2: chance(0.4) ? `Flat ${int(101, 1204)}` : "",
        city: loc.city,
        state: loc.state,
        pincode: loc.pin,
        country: "India",
      },
      status: i % 17 === 9 ? "blocked" : "active",
      createdAt: daysAgo(int(10, 540)),
    };
  });
}

/* ---------------- Orders ---------------- */

const FLOW: OrderStatus[] = ["Pending", "Confirmed", "Processing", "Shipped", "Out for Delivery", "Delivered"];

function buildTimeline(status: OrderStatus, created: number): OrderTimelineEntry[] {
  const steps: OrderTimelineEntry[] = [];
  const notes: Record<string, string> = {
    Pending: "Order placed by customer",
    Confirmed: "Payment verified and order confirmed",
    Processing: "Items picked and being packed at warehouse",
    Shipped: "Handed over to courier partner",
    "Out for Delivery": "Out for delivery with local partner",
    Delivered: "Delivered to customer",
    Cancelled: "Order cancelled",
    Returned: "Return received and inspected",
  };
  let t = created;
  const until = status === "Cancelled" ? 2 : status === "Returned" ? FLOW.length : FLOW.indexOf(status) + 1;
  for (let i = 0; i < until; i++) {
    steps.push({ status: FLOW[i], date: new Date(t).toISOString(), note: notes[FLOW[i]] });
    t += int(4, 30) * 3_600_000;
  }
  if (status === "Cancelled" || status === "Returned") {
    steps.push({ status, date: new Date(t + 3 * DAY).toISOString(), note: notes[status] });
  }
  return steps;
}

export function seedOrders(products: Product[], customers: Customer[]): Order[] {
  const orders: Order[] = [];
  const now = Date.now();
  const count = 380;
  for (let i = 0; i < count; i++) {
    // Skew toward recent dates with a gentle seasonal growth curve.
    const age = Math.floor(Math.pow(rand(), 1.35) * 365);
    const created = now - age * DAY - int(0, 22) * 3_600_000;
    const customer = customers[Math.floor(Math.pow(rand(), 1.6) * customers.length)];
    const nItems = rand() < 0.68 ? 1 : rand() < 0.75 ? 2 : 3;
    const items: OrderItem[] = pickMany(products, nItems).map((p) => {
      const color = pick(p.colors).name;
      return {
        productId: p.id,
        name: p.name,
        sku: p.sku,
        image: p.thumbnail,
        size: pick(p.sizes),
        color,
        quantity: rand() < 0.85 ? 1 : 2,
        price: p.discountPrice ?? p.price,
        cost: p.costPrice,
      };
    });
    const subtotal = items.reduce((a, it) => a + it.price * it.quantity, 0);
    const useCoupon = chance(0.22);
    const discount = useCoupon ? Math.round(subtotal * 0.1) : 0;
    const tax = Math.round((subtotal - discount) * 0.18 * 100) / 100;
    const shipping = subtotal > 4999 ? 0 : 99;
    const total = Math.round(subtotal - discount + tax + shipping);

    let status: OrderStatus;
    if (age > 12) {
      const r = rand();
      status = r < 0.86 ? "Delivered" : r < 0.94 ? "Cancelled" : "Returned";
    } else if (age > 5) {
      status = pick(["Shipped", "Out for Delivery", "Delivered", "Delivered", "Cancelled"] as const);
    } else {
      status = pick(["Pending", "Pending", "Confirmed", "Processing", "Processing", "Shipped"] as const);
    }
    const paymentMethod: PaymentMethod = pick(["UPI", "UPI", "UPI", "Card", "Card", "Net Banking", "Wallet", "COD", "COD"] as const);
    let paymentStatus: PaymentStatus = "Paid";
    if (paymentMethod === "COD") paymentStatus = status === "Delivered" || status === "Returned" ? "Paid" : "Pending";
    if (status === "Cancelled") paymentStatus = paymentMethod === "COD" ? "Failed" : "Refunded";
    if (status === "Returned") paymentStatus = "Refunded";
    if (status === "Pending" && paymentMethod !== "COD" && chance(0.25)) paymentStatus = "Failed";

    orders.push({
      id: `ord_${i + 1}`,
      number: "",
      customerId: customer.id,
      customerName: customer.name,
      customerEmail: customer.email,
      customerPhone: customer.phone,
      shippingAddress: { ...customer.address },
      items,
      subtotal,
      discount,
      tax,
      shipping,
      total,
      couponCode: useCoupon ? pick(["WELCOME10", "TIPTOE10", "FESTIVE10"]) : undefined,
      paymentMethod,
      paymentStatus,
      status,
      timeline: buildTimeline(status, created),
      createdAt: new Date(created).toISOString(),
    });
  }
  orders.sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
  const n = orders.length;
  orders.forEach((o, idx) => {
    o.number = `SV-${10240 + (n - idx)}`;
  });
  return orders;
}

/* ---------------- Coupons ---------------- */

export function seedCoupons(): Coupon[] {
  const future = (d: number) => new Date(Date.now() + d * DAY).toISOString();
  const defs: Omit<Coupon, "id" | "createdAt">[] = [
    { code: "WELCOME10", description: "10% off on first order", type: "percentage", value: 10, minPurchase: 1999, maxDiscount: 1000, expiryDate: future(120), usageLimit: 5000, usedCount: 1284, active: true },
    { code: "TIPTOE10", description: "Store-wide 10% savings", type: "percentage", value: 10, minPurchase: 2999, maxDiscount: 1500, expiryDate: future(45), usageLimit: 2000, usedCount: 642, active: true },
    { code: "FLAT500", description: "Flat ₹500 off on ₹4,999+", type: "fixed", value: 500, minPurchase: 4999, maxDiscount: null, expiryDate: future(30), usageLimit: 1000, usedCount: 318, active: true },
    { code: "RUN20", description: "20% off running shoes", type: "percentage", value: 20, minPurchase: 6999, maxDiscount: 2500, expiryDate: future(14), usageLimit: 500, usedCount: 207, active: true },
    { code: "FESTIVE10", description: "Festive season special", type: "percentage", value: 10, minPurchase: 2499, maxDiscount: 1200, expiryDate: future(-10), usageLimit: 3000, usedCount: 2875, active: false },
    { code: "KIDS300", description: "₹300 off kids footwear", type: "fixed", value: 300, minPurchase: 1999, maxDiscount: null, expiryDate: future(60), usageLimit: 800, usedCount: 96, active: true },
    { code: "VIP1500", description: "Exclusive VIP reward", type: "fixed", value: 1500, minPurchase: 12999, maxDiscount: null, expiryDate: future(90), usageLimit: 150, usedCount: 41, active: true },
    { code: "FREESHIP", description: "Free shipping, any order", type: "fixed", value: 99, minPurchase: 0, maxDiscount: null, expiryDate: future(200), usageLimit: 10000, usedCount: 3410, active: true },
    { code: "SUMMER25", description: "Summer clearance sale", type: "percentage", value: 25, minPurchase: 3999, maxDiscount: 3000, expiryDate: future(-60), usageLimit: 1500, usedCount: 1500, active: false },
  ];
  return defs.map((d, i) => ({ ...d, id: `cpn_${i + 1}`, createdAt: daysAgo(int(20, 200)) }));
}

/* ---------------- Banners ---------------- */

export function seedBanners(): Banner[] {
  const defs = [
    { title: "Run The Future", subtitle: "Volt Racer Carbon", description: "Carbon-plated speed with next-gen foam. Built to break records.", buttonLabel: "Shop Running", buttonLink: "/collections/running", palette: 0, variant: "runner" as ShoeVariant },
    { title: "Own The Court", subtitle: "Skyrise Pro Hoops", description: "Explosive cushioning and ankle lockdown for every possession.", buttonLabel: "Shop Basketball", buttonLink: "/collections/basketball", palette: 2, variant: "high" as ShoeVariant },
    { title: "Crafted Elegance", subtitle: "The Formal Edit", description: "Hand-finished leather shoes for days that matter.", buttonLabel: "Explore Formals", buttonLink: "/collections/formal", palette: 8, variant: "formal" as ShoeVariant },
    { title: "Little Feet, Big Adventures", subtitle: "Kids Collection", description: "Light-up soles, easy straps and all-day comfort.", buttonLabel: "Shop Kids", buttonLink: "/collections/kids", palette: 4, variant: "kids" as ShoeVariant },
  ];
  return defs.map((d, i) => ({
    id: `bnr_${i + 1}`,
    title: d.title,
    subtitle: d.subtitle,
    description: d.description,
    buttonLabel: d.buttonLabel,
    buttonLink: d.buttonLink,
    desktopImage: bannerToken(d.palette, d.variant),
    mobileImage: bannerToken(d.palette, d.variant, true),
    active: i !== 3,
    order: i + 1,
    createdAt: daysAgo(int(5, 90)),
  }));
}

/* ---------------- Reviews ---------------- */

const REVIEW_TEXTS: { rating: number; title: string; comment: string }[] = [
  { rating: 5, title: "Best running shoes I've owned", comment: "Super light and the cushioning is incredible. Did a half marathon in these with zero discomfort." },
  { rating: 5, title: "Premium quality", comment: "The finish and stitching feel really premium. Fits true to size and looks even better in person." },
  { rating: 4, title: "Great but runs slightly narrow", comment: "Love the design and comfort, but I'd suggest going half a size up if you have wide feet." },
  { rating: 4, title: "Comfortable for daily wear", comment: "I wear these to office and on weekends. Very comfortable and easy to clean." },
  { rating: 3, title: "Decent, expected more", comment: "Good looking pair but the sole feels a bit stiff initially. Getting better after a week." },
  { rating: 5, title: "My son loves them", comment: "The velcro is easy for him to manage alone and they survived the playground for months." },
  { rating: 2, title: "Colour looks different", comment: "The shade is darker than the photos. Quality is okay but I was expecting a brighter tone." },
  { rating: 5, title: "Court ready!", comment: "Great grip and ankle support. My jumping feels more explosive. Highly recommend for hoopers." },
  { rating: 4, title: "Fast delivery, solid build", comment: "Arrived in two days, well packed. The leather is soft and the shoe looks classy." },
  { rating: 1, title: "Size issue", comment: "Ordered size 9 but it feels like an 8. Initiated an exchange, hope it goes smoothly." },
  { rating: 5, title: "Worth every rupee", comment: "Expensive but you can feel the difference. Breathable, light and looks sharp." },
  { rating: 4, title: "Stylish and versatile", comment: "Pairs well with jeans and chinos. Gets a lot of compliments." },
];

export function seedReviews(products: Product[], customers: Customer[]): Review[] {
  return Array.from({ length: 42 }, (_, i) => {
    const p = pick(products);
    const c = pick(customers);
    const t = pick(REVIEW_TEXTS);
    const status = i < 8 ? "pending" : i % 9 === 0 ? "rejected" : "approved";
    return {
      id: `rev_${i + 1}`,
      productId: p.id,
      productName: p.name,
      customerId: c.id,
      customerName: c.name,
      rating: t.rating,
      title: t.title,
      comment: t.comment,
      status,
      verified: chance(0.8),
      createdAt: daysAgo(i < 8 ? int(0, 4) : int(5, 200)),
    } satisfies Review;
  }).sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
}

/* ---------------- Stock history ---------------- */

export function seedStockHistory(products: Product[]): StockHistoryEntry[] {
  const reasons = ["New shipment received", "Damaged items written off", "Stock audit correction", "Returned to vendor", "Customer return restocked"];
  return Array.from({ length: 24 }, (_, i) => {
    const p = pick(products);
    const type = pick(["add", "add", "remove", "set"] as const);
    const size = pick(p.sizes);
    const before = int(2, 30);
    const quantity = int(1, 20);
    const after = type === "add" ? before + quantity : type === "remove" ? Math.max(0, before - quantity) : quantity;
    return {
      id: `stk_${i + 1}`,
      productId: p.id,
      productName: p.name,
      sku: p.sku,
      variant: `Size ${size}`,
      type,
      quantity,
      before,
      after,
      reason: type === "add" ? reasons[0] : type === "set" ? reasons[2] : pick(reasons.slice(1)),
      by: "Admin",
      createdAt: daysAgo(int(1, 60)),
    } satisfies StockHistoryEntry;
  }).sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
}

/* ---------------- Activities & notifications ---------------- */

export function seedActivities(orders: Order[]): Activity[] {
  const recent = orders.slice(0, 6);
  const base: Activity[] = [
    ...recent.map((o, i) => ({
      id: `act_o${i}`,
      type: "order" as const,
      message: `New order ${o.number} placed by ${o.customerName}`,
      createdAt: o.createdAt,
    })),
    { id: "act_p1", type: "product", message: "Product “Volt Racer Carbon” was updated", createdAt: daysAgo(1) },
    { id: "act_i1", type: "inventory", message: "Stock added for “Pulse Runner 4” (+24 units)", createdAt: daysAgo(2) },
    { id: "act_r1", type: "review", message: "New 5★ review on “Glide Max Elite”", createdAt: daysAgo(1) },
    { id: "act_c1", type: "coupon", message: "Coupon RUN20 created", createdAt: daysAgo(3) },
  ];
  return base.sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
}

export function seedNotifications(orders: Order[], products: Product[]): AppNotification[] {
  const low = products.filter((p) => p.stock <= p.lowStockThreshold).slice(0, 2);
  const pending = orders.filter((o) => o.status === "Pending").slice(0, 2);
  return [
    ...pending.map((o, i) => ({
      id: `ntf_o${i}`,
      title: "New order received",
      message: `${o.number} from ${o.customerName}`,
      type: "info" as const,
      href: `/orders/${o.id}`,
      read: false,
      createdAt: o.createdAt,
    })),
    ...low.map((p, i) => ({
      id: `ntf_s${i}`,
      title: p.stock === 0 ? "Out of stock" : "Low stock alert",
      message: `${p.name} has ${p.stock} units left`,
      type: (p.stock === 0 ? "danger" : "warning") as "danger" | "warning",
      href: `/inventory?product=${p.id}`,
      read: false,
      createdAt: daysAgo(1),
    })),
    {
      id: "ntf_r1",
      title: "Reviews awaiting moderation",
      message: "8 new reviews need your approval",
      type: "warning",
      href: "/reviews",
      read: true,
      createdAt: daysAgo(2),
    },
    {
      id: "ntf_w1",
      title: "Weekly report ready",
      message: "Your sales summary for last week is available",
      type: "success",
      href: "/reports",
      read: true,
      createdAt: daysAgo(4),
    },
  ];
}

/* ---------------- Content & settings ---------------- */

export function seedContent(products: Product[]): WebsiteContent {
  return {
    hero: {
      eyebrow: "New Season Drop",
      title: "Walk Lighter, Go Further",
      subtitle: "Premium performance and lifestyle footwear, engineered for every stride.",
      ctaLabel: "Shop Now",
      ctaLink: "/shop",
      secondaryLabel: "Explore 3D",
      secondaryLink: "/3d-studio",
      image: bannerToken(0, "runner"),
    },
    featuredProductIds: products.filter((p) => p.featured).map((p) => p.id),
    promos: [
      { id: "promo_1", title: "Up to 40% Off", text: "End of season sale on select sneakers", image: shoeToken(5, "low", 0), link: "/sale", active: true },
      { id: "promo_2", title: "Free Shipping", text: "On all orders above ₹4,999", image: shoeToken(1, "runner", 0), link: "/shipping", active: true },
      { id: "promo_3", title: "Members Get More", text: "Join TipToe Club for early access drops", image: shoeToken(3, "high", 0), link: "/club", active: false },
    ],
    announcement: {
      enabled: true,
      text: "Festive drop is live — use code TIPTOE10 for 10% off sitewide",
      link: "/sale",
      background: "#C6FF00",
    },
    footer: {
      about: "TIPTOE is India's premium destination for performance and lifestyle footwear, curated from the world's most innovative makers.",
      copyright: "© 2026 TIPTOE Retail Pvt. Ltd. All rights reserved.",
      newsletterTitle: "Join the TipToe Club",
      newsletterText: "Get early access to drops, exclusive offers and style edits.",
    },
    contact: {
      email: "support@tiptoe.com",
      phone: "+91 80 4567 8900",
      whatsapp: "+91 98765 43210",
      address: "4th Floor, TipToe Tower, 100 Feet Road, Indiranagar, Bengaluru 560038",
      hours: "Mon–Sat, 9:00 AM – 8:00 PM IST",
    },
    social: {
      instagram: "https://instagram.com/tiptoe",
      facebook: "https://facebook.com/tiptoe",
      twitter: "https://x.com/tiptoe",
      youtube: "https://youtube.com/@tiptoe",
      linkedin: "https://linkedin.com/company/tiptoe",
    },
  };
}

export function seedSettings(): StoreSettings {
  return {
    store: {
      name: "TIPTOE",
      tagline: "Premium Footwear Universe",
      email: "hello@tiptoe.com",
      phone: "+91 80 4567 8900",
      address: "4th Floor, TipToe Tower, 100 Feet Road, Indiranagar, Bengaluru, Karnataka 560038",
      gstin: "29ABCDE1234F1Z5",
      logo: "",
    },
    currency: { code: "INR", symbol: "₹", locale: "en-IN", decimals: 0, position: "before" },
    tax: { enabled: true, rate: 18, inclusive: false, label: "GST" },
    shipping: { flatRate: 99, freeShippingThreshold: 4999, expressRate: 249, estimatedDays: "3-5", codEnabled: true, codFee: 49 },
    profile: { name: "Aditi Rao", email: "admin@tiptoe.com", phone: "+91 98450 12345", role: "Super Admin", avatar: "" },
    theme: { mode: "light" /* was "dark" */, accent: "#C6FF00", surface: "midnight", reduceMotion: false, compactTables: false },
  };
}

/* ---------------- Full dataset ---------------- */

export function buildSeed() {
  const categories = seedCategories();
  const brands = seedBrands();
  const products = seedProducts();
  const customers = seedCustomers();
  const orders = seedOrders(products, customers);
  return {
    categories,
    brands,
    products,
    customers,
    orders,
    coupons: seedCoupons(),
    banners: seedBanners(),
    reviews: seedReviews(products, customers),
    stockHistory: seedStockHistory(products),
    activities: seedActivities(orders),
    notifications: seedNotifications(orders, products),
    content: seedContent(products),
    settings: seedSettings(),
  };
}

let cached: ReturnType<typeof buildSeed> | null = null;
/** Lazily build the seed once per page load (only used when LocalStorage is empty). */
export function getSeed() {
  if (!cached) cached = buildSeed();
  return cached;
}
