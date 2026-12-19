"use client";

import {
  ArrowLeft,
  Boxes,
  Copy,
  IndianRupee,
  MessageSquareText,
  PackageSearch,
  Pencil,
  Power,
  PowerOff,
  Rotate3d,
  ShoppingBag,
  Star,
  Trash2,
  TrendingUp,
} from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import { BarcodeCard } from "./BarcodeLabels";
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  CardBody,
  CardHeader,
  ColorDot,
  ConfirmDialog,
  EmptyState,
  Img,
  Rating,
  StatCard,
  StatusBadge,
} from "@/components/ui";
import { useCurrency } from "@/hooks/useCurrency";
import { saleLines } from "@/lib/analytics";
import { useBrandStore, useCategoryStore, useOrderStore, useProductStore, useReviewStore } from "@/store/entities";
import { cn } from "@/utils/cn";
import { isTotalOnlyStock } from "@/utils/variants";
import { formatDate, formatNumber, timeAgo } from "@/utils/format";
import { ModelPreview } from "./ModelViewer";
import { STOCK_LABEL, stockLevel, unitMargin, unitProfit, useProductActions } from "./productUtils";

export function ProductDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const fmt = useCurrency();
  const products = useProductStore((s) => s.items);
  const brands = useBrandStore((s) => s.items);
  const categories = useCategoryStore((s) => s.items);
  const orders = useOrderStore((s) => s.items);
  const reviews = useReviewStore((s) => s.items);
  const { duplicate, toggleActive, destroy } = useProductActions();
  const [activeImage, setActiveImage] = useState(0);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const product = useMemo(() => products.find((p) => p.id === id), [products, id]);

  const sales = useMemo(() => {
    if (!product) return { revenue: 0, orders: 0, units: 0, profit: 0 };
    let revenue = 0;
    let units = 0;
    let profit = 0;
    let count = 0;
    for (const o of orders) {
      if (o.status === "Cancelled" || o.status === "Returned") continue;
      const items = o.items.filter((it) => it.productId === product.id);
      if (!items.length) continue;
      count++;
      for (const it of items) {
        revenue += it.price * it.quantity;
        units += it.quantity;
      }
    }
    // Profit after order discounts, before GST (same rule as the reports).
    for (const l of saleLines(orders)) if (l.productId === product.id) profit += l.profit;
    return { revenue, orders: count, units, profit };
  }, [orders, product]);

  const productReviews = useMemo(
    () => (product ? reviews.filter((r) => r.productId === product.id).sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)) : []),
    [reviews, product],
  );
  const approvedAvg = useMemo(() => {
    const approved = productReviews.filter((r) => r.status === "approved");
    return approved.length ? approved.reduce((a, r) => a + r.rating, 0) / approved.length : product?.rating ?? 0;
  }, [productReviews, product]);

  if (!product) {
    return (
      <Card>
        <EmptyState
          icon={<PackageSearch />}
          title="Product not found"
          description="This product may have been deleted or the link is incorrect."
          action={
            <ButtonLink href="/products" size="sm" icon={<ArrowLeft className="h-3.5 w-3.5" />}>
              Back to products
            </ButtonLink>
          }
        />
      </Card>
    );
  }

  const brand = brands.find((b) => b.id === product.brandId);
  const category = categories.find((c) => c.id === product.categoryId);
  const gallery = product.images.length ? product.images : product.thumbnail ? [product.thumbnail] : [];
  const current = gallery[Math.min(activeImage, Math.max(0, gallery.length - 1))];
  const lvl = stockLevel(product);
  const totalOnly = isTotalOnlyStock(product);
  const selling = product.discountPrice ?? product.price;
  // const tax = (selling * product.taxPercent) / 100; // GST is now picked on the POS, not per product
  const maxSize = Math.max(1, ...product.sizes.map((s) => product.sizeStock[s] ?? 0));
  const maxColor = Math.max(1, ...product.colors.map((c) => product.colorStock[c.name] ?? 0));

  return (
    <>
      {/* Header */}
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <Link href="/products" className="mb-2 inline-flex items-center gap-1.5 text-xs text-muted hover:text-accent">
            <ArrowLeft className="h-3.5 w-3.5" /> All products
          </Link>
          <h1 className="truncate text-2xl font-semibold tracking-tight text-fg sm:text-[1.75rem]">{product.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs text-muted">{product.sku}</span>
            {/* Phase 1: drafts removed.
            <Badge tone={product.status === "published" ? "success" : "neutral"} dot>
              {product.status === "published" ? "Published" : "Draft"}
            </Badge>
            */}
            <Badge tone={product.active ? "accent" : "danger"}>{product.active ? "Active" : "Inactive"}</Badge>
            <StatusBadge status={STOCK_LABEL[lvl]} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" icon={product.active ? <PowerOff className="h-4 w-4" /> : <Power className="h-4 w-4" />} onClick={() => toggleActive(product)}>
            {product.active ? "Deactivate" : "Activate"}
          </Button>
          <Button variant="secondary" icon={<Copy className="h-4 w-4" />} onClick={() => duplicate(product, true)}>
            Duplicate
          </Button>
          <Button variant="danger" icon={<Trash2 className="h-4 w-4" />} onClick={() => setConfirmDelete(true)}>
            Delete
          </Button>
          <ButtonLink href={`/products/${product.id}/edit`} icon={<Pencil className="h-4 w-4" />}>
            Edit
          </ButtonLink>
        </div>
      </div>

      {/* Sales stats */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard index={0} label="Units sold" value={formatNumber(product.sold + sales.units)} icon={<TrendingUp />} highlight hint={`${sales.units} from tracked orders`} />
        <StatCard index={1} label="Order revenue" value={fmt(sales.revenue, { compact: true })} icon={<IndianRupee />} tone="success" hint="Excl. cancelled & returned" />
        <StatCard index={2} label="Orders" value={formatNumber(sales.orders)} icon={<ShoppingBag />} tone="info" />
        <StatCard index={3} label="Avg. rating" value={approvedAvg ? approvedAvg.toFixed(1) : "—"} icon={<Star />} tone="warning" hint={`${productReviews.length} reviews`} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        {/* Gallery */}
        <Card className="overflow-hidden">
          <div className="relative aspect-[4/3] bg-bg">
            <Img src={current} alt={product.name} className="h-full w-full" />
            <div className="absolute left-4 top-4 flex flex-wrap gap-1.5">
              {product.featured && <Badge tone="accent">Featured</Badge>}
              {product.newArrival && <Badge tone="info">New arrival</Badge>}
              {product.bestSeller && <Badge tone="warning">Best seller</Badge>}
            </div>
          </div>
          {gallery.length > 1 && (
            <div className="flex gap-2 overflow-x-auto border-t border-line p-3">
              {gallery.map((src, i) => (
                <button
                  key={`${i}-${src.slice(-16)}`}
                  type="button"
                  onClick={() => setActiveImage(i)}
                  className={cn(
                    "relative h-16 w-20 shrink-0 cursor-pointer overflow-hidden rounded-lg border transition-all",
                    i === activeImage ? "border-accent ring-2 ring-accent/30" : "border-line opacity-70 hover:opacity-100",
                  )}
                  aria-label={`Show image ${i + 1}`}
                >
                  <Img src={src} alt="" className="h-full w-full" />
                </button>
              ))}
            </div>
          )}
        </Card>

        {/* Key info */}
        <div className="space-y-6">
          <Card>
            <CardHeader icon={<IndianRupee />} title="Pricing" />
            <CardBody>
              <div className="flex flex-wrap items-baseline gap-3">
                <span className="text-3xl font-semibold tracking-tight text-fg">{fmt(selling)}</span>
                {product.discountPrice && (
                  <>
                    <span className="text-sm text-subtle line-through">{fmt(product.price)}</span>
                    <Badge tone="accent">{Math.round(((product.price - product.discountPrice) / product.price) * 100)}% off</Badge>
                  </>
                )}
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-line bg-bg/40 p-3 text-sm sm:grid-cols-4" /* was grid-cols-3 with GST rows */>
                <InfoItem label="Original price" value={product.costPrice ? fmt(product.costPrice) : "—"} />
                <InfoItem label="Sale price" value={fmt(product.price)} />
                <InfoItem label="Profit / pair" value={product.costPrice ? `${fmt(unitProfit(product))} · ${unitMargin(product).toFixed(0)}%` : "—"} />
                {/* <InfoItem label={`GST ${product.taxPercent}%`} value={fmt(tax, { decimals: 2 })} /> */}
                {/* <InfoItem label="Incl. tax" value={fmt(selling + tax, { decimals: 2 })} /> */}
                <InfoItem label="Profit earned" value={fmt(sales.profit)} />
              </dl>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Details" />
            <CardBody>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-4 text-sm sm:grid-cols-3">
                <InfoItem label="Brand" value={brand?.name ?? "—"} />
                <InfoItem label="Category" value={category?.name ?? "—"} />
                <InfoItem label="Gender" value={product.gender} />
                {/* Attributes removed from the product form: shoe type and material are no longer asked.
                <InfoItem label="Shoe type" value={product.shoeType} />
                <InfoItem label="Material" value={product.material} />
                */}
                <InfoItem label="Slug" value={<span className="font-mono text-xs">/{product.slug}</span>} />
                <InfoItem label="Created" value={formatDate(product.createdAt)} />
                <InfoItem label="Updated" value={product.updatedAt ? timeAgo(product.updatedAt) : "—"} />
                <InfoItem label="Rating" value={<Rating value={product.rating} showValue />} />
              </dl>
              {/* Only when there is one: the product form no longer asks for a description. */}
              {product.description && <p className="mt-5 border-t border-line pt-4 text-sm leading-relaxed text-muted">{product.description}</p>}
            </CardBody>
          </Card>

          <BarcodeCard product={product} />
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {/* Stock by size */}
        <Card>
          <CardHeader
            icon={<Boxes />}
            title="Stock by size"
            description={`Low stock threshold: ${product.lowStockThreshold} units`}
            action={<Badge tone={lvl === "in" ? "accent" : lvl === "low" ? "warning" : "danger"}>{product.stock} total</Badge>}
          />
          <CardBody className="space-y-2.5">
            {product.sizes.length === 0 ? (
              <p className="text-xs text-subtle">No sizes set — tracked by total stock ({product.stock} units).</p>
            ) : (
              <>
                {totalOnly && product.stock > 0 && (
                  <p className="text-xs text-subtle">Tracked by total stock ({product.stock} units) — per-size counts are not set.</p>
                )}
                {product.sizes.map((s) => {
                  const qty = product.sizeStock[s] ?? 0;
                  return <StockBar key={s} label={`Size ${s}`} qty={qty} max={maxSize} />;
                })}
              </>
            )}
            <ButtonLink href={`/inventory?product=${product.id}`} variant="outline" size="sm" className="mt-3">
              Adjust stock
            </ButtonLink>
          </CardBody>
        </Card>

        {/* Stock by color */}
        <Card>
          <CardHeader title="Stock by color" description={product.colors.length ? `${product.colors.length} colorways` : "Optional"} />
          <CardBody className="space-y-2.5">
            {product.colors.length === 0 ? (
              <p className="text-xs text-subtle">No colours set for this product.</p>
            ) : (
              product.colors.map((c) => (
                <StockBar key={c.name} label={c.name} qty={product.colorStock[c.name] ?? 0} max={maxColor} swatch={c.hex} />
              ))
            )}
          </CardBody>
        </Card>

        {/* 3D model */}
        <Card>
          <CardHeader
            icon={<Rotate3d />}
            title="3D model"
            description={product.model3d ? product.model3d.name : "No model attached"}
            action={
              !product.model3d && (
                <ButtonLink href={`/products/${product.id}/edit`} variant="ghost" size="sm">
                  Add model
                </ButtonLink>
              )
            }
          />
          <CardBody>
            <ModelPreview model={product.model3d} className="aspect-video" />
          </CardBody>
        </Card>

        {/* Reviews */}
        <Card>
          <CardHeader
            icon={<MessageSquareText />}
            title="Recent reviews"
            description={`${productReviews.length} total`}
            /* Phase 1: Reviews is hidden from the menu.
            action={
              <ButtonLink href="/reviews" variant="ghost" size="sm">
                Moderate
              </ButtonLink>
            }
            */
          />
          <CardBody className="space-y-3">
            {productReviews.length === 0 ? (
              <EmptyState className="py-8" icon={<MessageSquareText />} title="No reviews yet" description="Customer reviews for this product will appear here." />
            ) : (
              productReviews.slice(0, 4).map((r) => (
                <div key={r.id} className="rounded-xl border border-line bg-bg/40 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Rating value={r.rating} size={12} />
                      <span className="text-sm font-medium text-fg">{r.title}</span>
                    </div>
                    <StatusBadge status={r.status} />
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted">{r.comment}</p>
                  <p className="mt-2 text-[11px] text-subtle">
                    {r.customerName} · {timeAgo(r.createdAt)}
                    {r.verified && <span className="text-accent"> · Verified buyer</span>}
                  </p>
                </div>
              ))
            )}
          </CardBody>
        </Card>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => {
          destroy(product);
          setConfirmDelete(false);
          router.push("/products");
        }}
        title="Delete this product?"
        description={`“${product.name}” will be permanently removed from your catalog. This cannot be undone.`}
      />
    </>
  );
}

function InfoItem({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] uppercase tracking-wider text-subtle">{label}</dt>
      <dd className="mt-1 truncate font-medium text-fg">{value}</dd>
    </div>
  );
}

function StockBar({ label, qty, max, swatch }: { label: string; qty: number; max: number; swatch?: string }) {
  const pct = Math.round((qty / max) * 100);
  const tone = qty === 0 ? "bg-danger" : qty <= 3 ? "bg-warning" : "bg-accent";
  return (
    <div className="flex items-center gap-3">
      <span className="flex w-20 shrink-0 items-center gap-2 text-xs text-muted">
        {swatch && <ColorDot hex={swatch} />}
        <span className="truncate">{label}</span>
      </span>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-card-2">
        <div className={cn("h-full rounded-full transition-all duration-500", tone)} style={{ width: `${Math.max(qty ? 4 : 0, pct)}%` }} />
      </div>
      <span className={cn("w-10 text-right text-xs tabular-nums", qty === 0 ? "text-danger" : "text-fg")}>{qty}</span>
    </div>
  );
}
