"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, Minus, Plus, Equal } from "lucide-react";
import { useMemo } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { Button, ColorDot, Field, Img, Input, Select } from "@/components/ui";
import { adjustStock } from "@/store/actions";
import { useProductStore } from "@/store/entities";
import { toast } from "@/store/ui";
import type { Product, StockAdjustmentType } from "@/types";
import { cn } from "@/utils/cn";
import { colorsForSize, variantQty } from "@/utils/variants";
import { sortSizes, type AdjustTarget } from "./stock";

/**
 * Products with stock per size + colour: after the size (or colour) comes the colour (or size).
 * Returns the choices for that second step, with their stock.
 */
function secondOptions(p: Product | undefined, kind: "size" | "color", key: string) {
  if (!p?.variantStock) return [];
  if (kind === "size") return colorsForSize(p, key).map((c) => ({ key: c.name, label: c.name, hex: c.hex as string | undefined, qty: variantQty(p, key, c.name) }));
  return sortSizes(p.sizes)
    .filter((sz) => key in (p.variantStock![sz] ?? {}))
    .map((sz) => ({ key: sz, label: `Size ${sz}`, hex: undefined as string | undefined, qty: variantQty(p, sz, key) }));
}

/** Size and colour picked, for products with stock per size + colour. */
function resolveVariant(p: Product | undefined, kind: "size" | "color", key: string, second: string) {
  const opts = secondOptions(p, kind, key);
  const sec = opts.some((o) => o.key === second) ? second : (opts[0]?.key ?? "");
  return kind === "size" ? { size: key, color: sec } : { size: sec, color: key };
}

const QUICK_REASONS = [
  "New shipment received",
  "Customer return restocked",
  "Damaged items written off",
  "Stock audit correction",
  "Returned to vendor",
  "Transferred to store",
];

const TYPES: { value: StockAdjustmentType; label: string; icon: typeof Plus; hint: string }[] = [
  { value: "add", label: "Add", icon: Plus, hint: "Increase stock" },
  { value: "remove", label: "Remove", icon: Minus, hint: "Decrease stock" },
  { value: "set", label: "Set", icon: Equal, hint: "Set exact count" },
];

interface StockAdjustFormProps {
  target?: AdjustTarget | null;
  onDone: () => void;
}

export function StockAdjustForm({ target, onDone }: StockAdjustFormProps) {
  const products = useProductStore((s) => s.items);
  const sorted = useMemo(() => [...products].sort((a, b) => a.name.localeCompare(b.name)), [products]);

  const initialProduct = products.find((p) => p.id === target?.productId) ?? sorted[0];
  const initialKind = target?.variantKind ?? "size";
  const initialKey =
    target?.variantKey ??
    (initialProduct ? (initialKind === "size" ? sortSizes(initialProduct.sizes)[0] : initialProduct.colors[0]?.name) : "") ??
    "";

  const schema = useMemo(
    () =>
      z
        .object({
          productId: z.string().min(1, "Select a product"),
          variantKind: z.enum(["size", "color"]),
          variantKey: z.string().min(1, "Select a variant"),
          second: z.string(),
          type: z.enum(["add", "remove", "set"]),
          quantity: z
            .number({ error: "Enter a quantity" })
            .int("Quantity must be a whole number")
            .min(0, "Quantity cannot be negative")
            .max(10000, "Quantity is too large"),
          reason: z.string().trim().min(3, "Please provide a reason").max(120, "Keep it under 120 characters"),
        })
        .superRefine((v, ctx) => {
          if (v.type !== "set" && v.quantity < 1) {
            ctx.addIssue({ code: "custom", path: ["quantity"], message: "Quantity must be at least 1" });
          }
          if (v.type === "remove") {
            const p = products.find((x) => x.id === v.productId);
            // const current = p ? ((v.variantKind === "size" ? p.sizeStock : p.colorStock)[v.variantKey] ?? 0) : 0;
            const rv = resolveVariant(p, v.variantKind, v.variantKey, v.second);
            const current = !p ? 0 : p.variantStock ? variantQty(p, rv.size, rv.color) : ((v.variantKind === "size" ? p.sizeStock : p.colorStock)[v.variantKey] ?? 0);
            if (v.quantity > current) {
              ctx.addIssue({ code: "custom", path: ["quantity"], message: `Only ${current} units available to remove` });
            }
          }
        }),
    [products],
  );

  type Values = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      productId: initialProduct?.id ?? "",
      variantKind: initialKind,
      variantKey: initialKey,
      second: "",
      type: "add",
      quantity: 10,
      reason: "",
    },
  });

  const [productId, variantKind, variantKey, type, quantity, second] = useWatch({
    control,
    name: ["productId", "variantKind", "variantKey", "type", "quantity", "second"],
  });
  const product = products.find((p) => p.id === productId);

  const variants = useMemo(() => {
    if (!product) return [];
    if (variantKind === "size") return sortSizes(product.sizes).map((s) => ({ key: s, label: `Size ${s}`, qty: product.sizeStock[s] ?? 0, hex: undefined as string | undefined }));
    return product.colors.map((c) => ({ key: c.name, label: c.name, qty: product.colorStock[c.name] ?? 0, hex: c.hex as string | undefined }));
  }, [product, variantKind]);

  // const current = variants.find((v) => v.key === variantKey)?.qty ?? 0;
  const isVariant = !!product?.variantStock;
  const seconds = secondOptions(product, variantKind, variantKey);
  const picked = resolveVariant(product, variantKind, variantKey, second);
  const current = isVariant && product ? variantQty(product, picked.size, picked.color) : (variants.find((v) => v.key === variantKey)?.qty ?? 0);
  const q = Number.isFinite(quantity) ? quantity : 0;
  const next = type === "add" ? current + q : type === "remove" ? Math.max(0, current - q) : q;

  const pickFirstVariant = (pid: string, kind: "size" | "color") => {
    const p = products.find((x) => x.id === pid);
    const first = p ? (kind === "size" ? sortSizes(p.sizes)[0] : p.colors[0]?.name) : "";
    setValue("variantKey", first ?? "", { shouldValidate: false });
  };

  const onSubmit = async (v: Values) => {
    // const res = await adjustStock({ ...v, reason: v.reason.trim() });
    const pv = products.find((x) => x.id === v.productId);
    const rv = resolveVariant(pv, v.variantKind, v.variantKey, v.second);
    const base = { productId: v.productId, type: v.type, quantity: v.quantity, reason: v.reason.trim() };
    if (pv?.variantStock && (!rv.size || !rv.color)) {
      toast.error("Adjustment failed", "Choose a size and a colour");
      return;
    }
    const res = await adjustStock(
      pv?.variantStock ? { ...base, variantKind: "size", variantKey: rv.size, color: rv.color } : { ...base, variantKind: v.variantKind, variantKey: v.variantKey },
    );
    if (!res.ok) {
      toast.error("Adjustment failed", res.error);
      return;
    }
    const p = products.find((x) => x.id === v.productId);
    // toast.success("Stock updated", `${p?.name ?? "Product"} · ${v.variantKind} ${v.variantKey}: ${res.before} → ${res.after}`);
    toast.success("Stock updated", `${p?.name ?? "Product"} · ${p?.variantStock ? `size ${rv.size} · ${rv.color}` : `${v.variantKind} ${v.variantKey}`}: ${res.before} → ${res.after}`);
    onDone();
  };

  if (!sorted.length) {
    return <p className="py-6 text-center text-sm text-muted">Add products before adjusting inventory.</p>;
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      <Field label="Product" htmlFor="adj-product" error={errors.productId?.message} required>
        <div className="flex items-center gap-3">
          <Img src={product?.thumbnail} alt={product?.name ?? ""} className="h-10 w-10 shrink-0 rounded-lg border border-line" />
          <div className="flex-1">
            <Select
              id="adj-product"
              error={!!errors.productId}
              options={sorted.map((p) => ({ label: `${p.name} · ${p.sku} (${p.stock} units)`, value: p.id }))}
              {...register("productId", { onChange: (e) => pickFirstVariant(e.target.value, variantKind) })}
            />
          </div>
        </div>
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Variant type" required>
          <Controller
            control={control}
            name="variantKind"
            render={({ field }) => (
              <div className="grid grid-cols-2 gap-1 rounded-xl border border-line bg-bg/60 p-1">
                {(["size", "color"] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      field.onChange(k);
                      pickFirstVariant(productId, k);
                    }}
                    aria-pressed={field.value === k}
                    className={cn(
                      "h-8 cursor-pointer rounded-lg text-xs font-medium capitalize transition-colors",
                      field.value === k ? "bg-accent text-accent-fg" : "text-muted hover:text-fg",
                    )}
                  >
                    {k}-wise
                  </button>
                ))}
              </div>
            )}
          />
        </Field>
        <Field label={variantKind === "size" ? "Size" : "Color"} htmlFor="adj-variant" error={errors.variantKey?.message} required>
          <Select
            id="adj-variant"
            error={!!errors.variantKey}
            options={variants.map((v) => ({ label: `${v.label} — ${v.qty} in stock`, value: v.key }))}
            {...register("variantKey")}
          />
        </Field>
      </div>

      {variants.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {variants.map((v) => (
            <button
              key={v.key}
              type="button"
              onClick={() => setValue("variantKey", v.key, { shouldValidate: true })}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] transition-colors",
                v.key === variantKey ? "border-accent bg-accent/10 text-accent" : "border-line text-muted hover:text-fg",
              )}
            >
              {v.hex && <ColorDot hex={v.hex} className="h-2.5 w-2.5" />}
              {variantKind === "size" ? v.key : v.label}
              <span className={cn("font-semibold", v.qty === 0 ? "text-danger" : v.qty <= 2 ? "text-warning" : "text-fg")}>{v.qty}</span>
            </button>
          ))}
        </div>
      )}

      {/* Stock per size + colour: pick the colour of the size (or the size of the colour). */}
      {isVariant && (
        <Field label={variantKind === "size" ? "Colour" : "Size"} htmlFor="adj-second" required>
          <Select
            id="adj-second"
            options={seconds.map((o) => ({ label: `${o.label} — ${o.qty} in stock`, value: o.key }))}
            value={variantKind === "size" ? picked.color : picked.size}
            onChange={(e) => setValue("second", e.target.value)}
          />
        </Field>
      )}

      <Field label="Adjustment" required>
        <Controller
          control={control}
          name="type"
          render={({ field }) => (
            <div className="grid grid-cols-3 gap-2">
              {TYPES.map((t) => {
                const Icon = t.icon;
                const active = field.value === t.value;
                return (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => field.onChange(t.value)}
                    aria-pressed={active}
                    className={cn(
                      "flex cursor-pointer flex-col items-center gap-1 rounded-xl border p-3 transition-colors",
                      active ? "border-accent bg-accent/10 text-accent" : "border-line bg-bg/40 text-muted hover:text-fg",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    <span className="text-xs font-semibold">{t.label}</span>
                    <span className="text-[10px] text-subtle">{t.hint}</span>
                  </button>
                );
              })}
            </div>
          )}
        />
      </Field>

      <div className="grid items-end gap-4 sm:grid-cols-[1fr_auto]">
        <Field label={type === "set" ? "New quantity" : "Quantity"} htmlFor="adj-qty" error={errors.quantity?.message} required>
          <Input id="adj-qty" type="number" min={0} step={1} inputMode="numeric" error={!!errors.quantity} {...register("quantity", { valueAsNumber: true })} />
        </Field>
        <div className="flex h-10 items-center gap-3 rounded-xl border border-line bg-bg/40 px-4 text-sm">
          <span className="text-muted">
            Current <span className="font-semibold text-fg">{current}</span>
          </span>
          <ArrowRight className="h-4 w-4 text-subtle" />
          <span className="text-muted">
            New{" "}
            <span className={cn("font-semibold", next > current ? "text-success" : next < current ? "text-danger" : "text-fg")}>{next}</span>
          </span>
        </div>
      </div>

      <Field label="Reason" htmlFor="adj-reason" error={errors.reason?.message} required>
        <Input id="adj-reason" placeholder="Why is stock changing?" error={!!errors.reason} {...register("reason")} />
      </Field>
      <div className="-mt-2 flex flex-wrap gap-1.5">
        {QUICK_REASONS.map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setValue("reason", r, { shouldValidate: true })}
            className="cursor-pointer rounded-full border border-line px-2.5 py-1 text-[11px] text-muted transition-colors hover:border-accent/40 hover:text-accent"
          >
            {r}
          </button>
        ))}
      </div>

      <div className="flex justify-end gap-2 border-t border-line pt-4">
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={isSubmitting}>
          Apply adjustment
        </Button>
      </div>
    </form>
  );
}
