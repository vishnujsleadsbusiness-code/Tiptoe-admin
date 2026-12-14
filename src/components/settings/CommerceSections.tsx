"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Coins, Percent, Truck } from "lucide-react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { Field, Input, Select, Switch } from "@/components/ui";
import { logActivity } from "@/store/actions";
import { useSettingsStore } from "@/store/settings";
import { toast } from "@/store/ui";
import { cn } from "@/utils/cn";
import { formatCurrency } from "@/utils/format";
import { FormActions, Segmented, SectionCard } from "./shared";

/* ---------------- Currency ---------------- */

const currencySchema = z.object({
  code: z.string().trim().regex(/^[A-Z]{3}$/, "Use a 3-letter ISO code, e.g. INR"),
  symbol: z.string().trim().min(1, "Symbol is required").max(4, "Max 4 characters"),
  locale: z.string().min(2, "Locale is required"),
  decimals: z.number({ error: "Choose decimal places" }).int().min(0).max(2),
  position: z.enum(["before", "after"]),
});
type CurrencyValues = z.infer<typeof currencySchema>;

const PRESETS: CurrencyValues[] = [
  { code: "INR", symbol: "₹", locale: "en-IN", decimals: 0, position: "before" },
  { code: "INR", symbol: "₹", locale: "en-IN", decimals: 2, position: "before" },
  { code: "INR", symbol: "Rs.", locale: "en-IN", decimals: 2, position: "before" },
];

const LOCALES = [
  { label: "English (India) · 1,23,456", value: "en-IN" },
  { label: "Hindi (India) · १,२३,४५६", value: "hi-IN" },
  { label: "English (US) · 123,456", value: "en-US" },
  { label: "English (UK) · 123,456", value: "en-GB" },
];

export function CurrencySection() {
  const saved = useSettingsStore((s) => s.settings.currency);
  const updateSection = useSettingsStore((s) => s.updateSection);
  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<CurrencyValues>({ resolver: zodResolver(currencySchema), defaultValues: saved });
  const v = useWatch({ control });
  const preview = {
    code: v.code ?? "INR",
    symbol: v.symbol || "₹",
    locale: v.locale || "en-IN",
    decimals: Number.isFinite(v.decimals) ? Number(v.decimals) : 0,
    position: v.position ?? "before",
  } as const;

  const onSubmit = (values: CurrencyValues) => {
    updateSection("currency", values);
    reset(values);
    logActivity("settings", `Currency settings updated (${values.code} ${values.symbol})`);
    toast.success("Currency settings saved", `Prices now display as ${formatCurrency(12499, values)}.`);
  };

  return (
    <SectionCard title="Currency settings" description="How prices are displayed throughout the admin. Store currency: Indian Rupee (INR)." icon={<Coins />}>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-3">
          {[1299, 124999.5, 18750000].map((n) => (
            <div key={n} className="rounded-xl border border-line bg-bg/40 p-4">
              <p className="text-[11px] uppercase tracking-wider text-subtle">Preview</p>
              <p className="mt-1 text-xl font-semibold tabular-nums text-fg">{formatCurrency(n, preview)}</p>
              <p className="text-[11px] text-subtle">Compact: {formatCurrency(n, preview, { compact: true })}</p>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p, i) => (
            <button
              key={i}
              type="button"
              onClick={() => {
                (Object.keys(p) as (keyof CurrencyValues)[]).forEach((k) => setValue(k, p[k] as never, { shouldDirty: true, shouldValidate: true }));
              }}
              className="cursor-pointer rounded-lg border border-line bg-bg/40 px-3 py-1.5 text-xs text-muted transition-colors hover:border-accent/50 hover:text-accent"
            >
              {formatCurrency(1499, p, { decimals: p.decimals })} preset
            </button>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Currency code" htmlFor="cur-code" required error={errors.code?.message}>
            <Input id="cur-code" className="font-mono uppercase" maxLength={3} error={!!errors.code} {...register("code", { setValueAs: (x: string) => String(x ?? "").toUpperCase() })} />
          </Field>
          <Field label="Symbol" htmlFor="cur-symbol" required error={errors.symbol?.message}>
            <Input id="cur-symbol" error={!!errors.symbol} {...register("symbol")} />
          </Field>
          <Field label="Number format" htmlFor="cur-locale" required error={errors.locale?.message}>
            <Select id="cur-locale" options={LOCALES} {...register("locale")} />
          </Field>
          <Field label="Decimal places" htmlFor="cur-dec" error={errors.decimals?.message}>
            <Select
              id="cur-dec"
              options={[
                { label: "0 · ₹1,299", value: "0" },
                { label: "1 · ₹1,299.0", value: "1" },
                { label: "2 · ₹1,299.00", value: "2" },
              ]}
              {...register("decimals", { setValueAs: (x) => Number(x) })}
            />
          </Field>
          <Field label="Symbol position">
            <Controller
              control={control}
              name="position"
              render={({ field }) => (
                <Segmented
                  className="flex w-full"
                  value={field.value}
                  onChange={field.onChange}
                  options={[
                    { value: "before", label: "Before (₹100)" },
                    { value: "after", label: "After (100 ₹)" },
                  ]}
                />
              )}
            />
          </Field>
        </div>
        <FormActions dirty={isDirty} saving={isSubmitting} onReset={() => reset(saved)} />
      </form>
    </SectionCard>
  );
}

/* ---------------- Tax ---------------- */

const taxSchema = z.object({
  enabled: z.boolean(),
  label: z.string().trim().min(2, "Label is required").max(12),
  rate: z.number({ error: "Tax rate is required" }).min(0, "Cannot be negative").max(40, "Max 40%"),
  inclusive: z.boolean(),
});
type TaxValues = z.infer<typeof taxSchema>;

export function TaxSection() {
  const saved = useSettingsStore((s) => s.settings.tax);
  const currency = useSettingsStore((s) => s.settings.currency);
  const updateSection = useSettingsStore((s) => s.updateSection);
  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<TaxValues>({ resolver: zodResolver(taxSchema), defaultValues: saved });
  const v = useWatch({ control });
  const rate = Number.isFinite(v.rate) ? Number(v.rate) : 0;
  const base = 9999;
  const tax = v.enabled ? (v.inclusive ? base - base / (1 + rate / 100) : (base * rate) / 100) : 0;
  const total = v.enabled && !v.inclusive ? base + tax : base;

  const onSubmit = (values: TaxValues) => {
    updateSection("tax", values);
    reset(values);
    logActivity("settings", `Tax settings updated (${values.label} ${values.rate}%)`);
    toast.success("Tax settings saved");
  };

  return (
    <SectionCard title="Tax settings" description="Goods and Services Tax applied to orders." icon={<Percent />}>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-6 lg:grid-cols-[1fr_280px]">
        <div className="space-y-4">
          <Controller
            control={control}
            name="enabled"
            render={({ field }) => (
              <div className="rounded-xl border border-line bg-bg/40 p-4">
                <Switch checked={field.value} onChange={field.onChange} label="Charge tax on orders" description="Disable if your store is not GST registered." />
              </div>
            )}
          />
          <div className={cn("grid gap-4 sm:grid-cols-2", !v.enabled && "pointer-events-none opacity-50")}>
            <Field label="Tax label" htmlFor="tax-label" required error={errors.label?.message}>
              <Input id="tax-label" error={!!errors.label} {...register("label")} />
            </Field>
            <Field label="Default rate (%)" htmlFor="tax-rate" required error={errors.rate?.message}>
              <Input id="tax-rate" type="number" step="0.01" error={!!errors.rate} {...register("rate", { valueAsNumber: true })} />
            </Field>
            <div className="flex flex-wrap gap-2 sm:col-span-2">
              {[0, 5, 12, 18, 28].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setValue("rate", r, { shouldDirty: true, shouldValidate: true })}
                  className={cn(
                    "cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
                    rate === r ? "border-accent bg-accent/10 text-accent" : "border-line text-muted hover:text-fg",
                  )}
                >
                  GST {r}%
                </button>
              ))}
            </div>
            <Controller
              control={control}
              name="inclusive"
              render={({ field }) => (
                <div className="rounded-xl border border-line bg-bg/40 p-4 sm:col-span-2">
                  <Switch checked={field.value} onChange={field.onChange} label="Prices include tax" description="When on, product prices already contain GST." />
                </div>
              )}
            />
          </div>
        </div>
        <div className="h-fit rounded-2xl border border-line bg-bg/40 p-4 text-sm">
          <p className="text-xs font-medium uppercase tracking-wider text-subtle">Example order</p>
          <dl className="mt-3 space-y-2">
            <div className="flex justify-between">
              <dt className="text-muted">Product price</dt>
              <dd className="tabular-nums text-fg">{formatCurrency(base, currency, { decimals: 2 })}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">
                {v.label || "Tax"} {v.enabled ? `${rate}%` : "(off)"} {v.inclusive && v.enabled ? "incl." : ""}
              </dt>
              <dd className="tabular-nums text-fg">{formatCurrency(tax, currency, { decimals: 2 })}</dd>
            </div>
            <div className="flex justify-between border-t border-line pt-2 font-semibold">
              <dt className="text-fg">Customer pays</dt>
              <dd className="tabular-nums text-accent">{formatCurrency(total, currency, { decimals: 2 })}</dd>
            </div>
          </dl>
        </div>
        <div className="lg:col-span-2">
          <FormActions dirty={isDirty} saving={isSubmitting} onReset={() => reset(saved)} />
        </div>
      </form>
    </SectionCard>
  );
}

/* ---------------- Shipping ---------------- */

const shippingSchema = z.object({
  flatRate: z.number({ error: "Flat rate is required" }).min(0, "Cannot be negative"),
  freeShippingThreshold: z.number({ error: "Threshold is required" }).min(0, "Cannot be negative"),
  expressRate: z.number({ error: "Express rate is required" }).min(0, "Cannot be negative"),
  estimatedDays: z.string().trim().regex(/^\d{1,2}(-\d{1,2})?$/, "Use a number or range, e.g. 3-5"),
  codEnabled: z.boolean(),
  codFee: z.number({ error: "COD fee is required" }).min(0, "Cannot be negative"),
});
type ShippingValues = z.infer<typeof shippingSchema>;

export function ShippingSection() {
  const saved = useSettingsStore((s) => s.settings.shipping);
  const currency = useSettingsStore((s) => s.settings.currency);
  const updateSection = useSettingsStore((s) => s.updateSection);
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<ShippingValues>({ resolver: zodResolver(shippingSchema), defaultValues: saved });
  const v = useWatch({ control });
  const fmt = (n?: number) => formatCurrency(Number.isFinite(n) ? Number(n) : 0, currency);

  const onSubmit = (values: ShippingValues) => {
    updateSection("shipping", values);
    reset(values);
    logActivity("settings", "Shipping settings updated");
    toast.success("Shipping settings saved");
  };

  return (
    <SectionCard title="Shipping settings" description="Delivery charges and timelines for orders across India." icon={<Truck />}>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Standard flat rate" htmlFor="sh-flat" required error={errors.flatRate?.message}>
            <Input id="sh-flat" type="number" prefix="₹" error={!!errors.flatRate} {...register("flatRate", { valueAsNumber: true })} />
          </Field>
          <Field label="Free shipping above" htmlFor="sh-free" required error={errors.freeShippingThreshold?.message}>
            <Input id="sh-free" type="number" prefix="₹" error={!!errors.freeShippingThreshold} {...register("freeShippingThreshold", { valueAsNumber: true })} />
          </Field>
          <Field label="Express rate" htmlFor="sh-exp" required error={errors.expressRate?.message}>
            <Input id="sh-exp" type="number" prefix="₹" error={!!errors.expressRate} {...register("expressRate", { valueAsNumber: true })} />
          </Field>
          <Field label="Estimated delivery (days)" htmlFor="sh-days" required error={errors.estimatedDays?.message}>
            <Input id="sh-days" placeholder="3-5" error={!!errors.estimatedDays} {...register("estimatedDays")} />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Controller
            control={control}
            name="codEnabled"
            render={({ field }) => (
              <div className="rounded-xl border border-line bg-bg/40 p-4">
                <Switch checked={field.value} onChange={field.onChange} label="Cash on Delivery" description="Allow customers to pay on delivery." />
              </div>
            )}
          />
          <Field label="COD handling fee" htmlFor="sh-cod" error={errors.codFee?.message}>
            <Input id="sh-cod" type="number" prefix="₹" disabled={!v.codEnabled} error={!!errors.codFee} {...register("codFee", { valueAsNumber: true })} />
          </Field>
        </div>
        <div className="rounded-xl border border-dashed border-line bg-bg/30 p-4 text-xs leading-relaxed text-muted">
          Orders below <span className="font-medium text-fg">{fmt(v.freeShippingThreshold)}</span> pay{" "}
          <span className="font-medium text-fg">{fmt(v.flatRate)}</span> standard or <span className="font-medium text-fg">{fmt(v.expressRate)}</span> express
          shipping, delivered in <span className="font-medium text-fg">{v.estimatedDays || "—"} days</span>.{" "}
          {v.codEnabled ? (
            <>
              COD is available for an extra <span className="font-medium text-fg">{fmt(v.codFee)}</span>.
            </>
          ) : (
            "COD is disabled."
          )}
        </div>
        <FormActions dirty={isDirty} saving={isSubmitting} onReset={() => reset(saved)} />
      </form>
    </SectionCard>
  );
}
