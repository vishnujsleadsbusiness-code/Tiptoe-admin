# TIPTOE Admin Dashboard

A premium **admin console** with light and dark modes, for a footwear e-commerce store, built with Next.js.
It is an **admin panel only** (no customer storefront) and a **frontend demo**: there is no backend.
All data is mock data persisted in your browser's **LocalStorage**, so every change survives a page refresh.

## Demo credentials

| Field    | Value                 |
| -------- | --------------------- |
| Email    | `admin@tiptoe.com`    |
| Password | `Admin@123`           |

> ⚠️ This is **demo authentication only**. Credentials and the session are stored in LocalStorage.
> It is not secure and must not be used for production.

## Getting started

Requirements: Node.js 20.19+ or 22.13+ and npm.

```bash
npm install
npm run dev -- --port 3001
```

Open **http://localhost:3001**. You'll be redirected to the login page.

Other scripts:

```bash
npm run build   # production build
npm start       # serve the production build
npm run lint    # ESLint
```

## Tech stack

Next.js 16 (App Router, Turbopack, Cache Components) · React 19 · TypeScript · Tailwind CSS v4 ·
Framer Motion · Zustand (with `persist`) · Lucide React · Recharts · React Hook Form · Zod

## Features

> **Phase 1 menu.** Inventory, Barcodes, Online Orders, Marketing (Coupons, Banners, Reviews), Website Content and Settings are hidden from the sidebar (and Settings from the profile menu). Their code and pages are kept: to bring one back, uncomment its line in `src/lib/navigation.ts`.
>
> **Profit.** Every product has an **original price** (what the shop paid per pair) next to its sale price; each sale stores that cost on the order line. Profit = selling price after discounts, before GST and shipping, minus the original price. It shows on the product list and page, the dashboard (Total Sales, Total Profit and a "Sales & profit" panel filtered by period, product and channel) and in **Reports → Profit** (filters by category, product and channel; chart; per-product table; CSV).

| Module | Highlights |
| --- | --- |
| **Auth** | Login with validation, password visibility, remember me, forgot password → reset code → reset password (demo), logout, protected routes |
| **Dashboard** | Revenue / orders / products / customers / pending / completed / low-stock KPIs, monthly revenue, daily sales, orders overview, category performance, recent orders, best sellers, top categories, activity feed, low-stock alerts |
| **Products** | Searchable, filterable and sortable table, bulk actions, add/edit form (basic info, pricing, multi-image upload + thumbnail, GLB/GLTF 3D model with live preview, size- and color-wise stock, attributes, status flags), detail page, duplicate, activate/deactivate, delete |
| **Categories / Brands** | Grid or table, CRUD with image or logo upload, active toggle, product counts, guarded delete |
| **Inventory** | Stock KPIs, size-wise and color-wise matrices, stock adjustment (add/remove/set) with reasons, stock history, low-stock alerts, CSV export |
| **POS / New Sale** | In-store checkout at `/pos`: USB/Bluetooth barcode scanners work anywhere on the page, a camera scanner (needs `localhost` or HTTPS), a product search dropdown (name, SKU, brand), a size and colour picker that respects stock, walk-in or saved customers (quick add), % / ₹ / coupon discounts, GST, round-off, hold and resume, Cash / UPI / Card / Wallet with change due, an 80 mm printable receipt. A completed sale deducts size and colour stock and creates a paid, delivered order marked "POS". Shortcuts: `F2` search, `F9` charge |
| **Barcodes & Labels** | Catalog → Barcodes (`/barcodes`): tick products and set label counts per size, choose a size barcode (`SKU-SIZE`, a POS scan adds that exact size) or a product barcode (SKU), pick the label stock (50×25, 38×25, 75×50, 100×50 mm rolls or A4 sheets of 24 / 40 with "skip used stickers"), choose what to print (brand, name, size, price, MRP, code), see a real-size preview. Print through the Windows print dialog (any label printer with its driver: TSC, TVS, Zebra, Xprinter, Honeywell, Godex…) or straight to the label printer over USB (WebUSB) or COM / Bluetooth (Web Serial) in TSPL or ZPL, with resolution, gap, darkness and speed settings, a test print and a `.prn` printer-file download. Product pages show the SKU barcode with a shortcut here |
| **Online Orders** | Website orders only (`/orders`): status tabs, filters and date range, bulk status updates, order details with timeline, status updates, cancel (demo), printable invoice (demo) |
| **POS Orders** | In-store bills only (`/pos-orders`): today / month / average-bill stats, Completed / Returned / Cancelled tabs, payment and cashier filters, receipt reprint, CSV export with cashier, cash received, change and reference |
| **Customers** | Customer list with lifetime stats, profile page with order history and reviews, add/edit, block/unblock |
| **Coupons** | Percentage or fixed discounts, min purchase, max discount, expiry, usage limit, active status |
| **Banners** | Homepage banners with desktop and mobile images, CTA, display order, active toggle, preview |
| **Reviews** | Moderation: approve, reject, delete, bulk actions, rating distribution |
| **Reports** | Sales, revenue, product, category, customer and order reports with date presets or a custom range, grouping, and CSV export |
| **Website Content** | Hero, featured products, promo blocks, announcement bar, footer, contact details, social links |
| **Settings** | Store info and logo, currency (INR ₹), tax, shipping, admin profile, password, theme (light/dark mode, accent, dark surface, motion, density), data export and reset |

UI conveniences: a light/dark mode toggle (sun/moon button in the top bar and on the sign-in screens), a collapsible sidebar (a drawer on mobile), global search (`Ctrl/⌘ + K`), a notifications dropdown, a profile menu, breadcrumbs, toasts, modals, skeleton loading, and empty and error states.

## Project structure

```
src/
  app/
    (auth)/            login, forgot-password, reset-password
    (admin)/           protected area (layout = sidebar + topbar + auth guard)
      dashboard/ products/ categories/ brands/ inventory/ orders/
      customers/ coupons/ banners/ reviews/ reports/ content/ settings/
  components/
    layout/            Sidebar, Topbar, GlobalSearch, Notifications, ProfileMenu, Breadcrumbs, AdminShell
    ui/                Button, form controls, Card, Badge, Modal, Dropdown, Tabs, DataTable, uploads, charts…
    dashboard/ products/ categories/ brands/ inventory/ orders/ customers/
    coupons/ banners/ reviews/ reports/ content/ settings/ auth/
  store/               Zustand stores (persisted CRUD factory, auth, settings, UI, cross-store actions)
  data/                seed data generator + constants
  hooks/ lib/ types/ utils/
```

`(auth)` and `(admin)` are route groups, so URLs stay `/login`, `/dashboard`, `/products` and so on.

## How data works

- On first load, a deterministic seed creates about 32 products, 9 categories, 10 fictional brands, 48 customers, 380 orders spread over the last year, coupons, banners and reviews.
- Every store is persisted to LocalStorage under `tiptoe:*` keys. Create, update and delete actions write through immediately.
- Product, category and banner images are real photos bundled in `public/images/` (they work offline). Records store short tokens such as `art:shoe:…`, which resolve to those photos, so LocalStorage stays small. Uploaded images are downscaled before they are stored.
- Uploaded 3D model files are kept as session-only `blob:` URLs, because they are too large for LocalStorage. Pasted model URLs persist. The 3D preview loads `<model-viewer>` from a CDN, so it needs network access.
- **Settings → Data** lets you export everything as JSON or **reset the demo data**.

## Notes

- The admin UI renders only in the browser (`use(browser())` inside a Suspense boundary), because all of its data lives in LocalStorage.
- Brand names, products, customers and orders are fictional demo data. Brand logos are generated monogram badges.
- Every screen is responsive down to 360px wide. On phones, data tables switch to stacked cards with a sort picker, and the sidebar becomes a slide-out menu.
- Photography comes from [Unsplash](https://unsplash.com) under the Unsplash License.
