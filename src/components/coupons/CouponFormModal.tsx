"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Percent, Scissors, Sparkles, Wand2 } from "lucide-react";
import { useMemo } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { Button, Field, Input, Modal, Switch, Textarea } from "@/components/ui";
import { useCurrency } from "@/hooks/useCurrency";
import { logActivity } from "@/store/actions";
import { useCouponStore } from "@/store/entities";
import { toast } from "@/store/ui";
import type { Coupon } from "@/types";
import { cn } from "@/utils/cn";
import { formatDate, toDateInput } from "@/utils/format";
import { uid } from "@/utils/helpers";
import { Segmented } from "../settings/shared";
import { generateCouponCode } from "./utils";

const baseSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3, "Code must be at least 3 characters")
    .max(20, "Code must be at most 20 characters")
    .regex(/^[A-Z0-9]+$/, "Use uppercase letters A–Z and digits only"),
  description: z.string().trim().min(3, "Add a short description").max(120, "Keep it under 120 characters"),
  type: z.enum(["percentage", "fixed"]),
  value: z.number({ error: "Discount value is required" }),
  minPurchase: z.number({ error: "Minimum purchase is required" }).min(0, "Cannot be negative"),
  maxDiscount: z.number({ error: "Enter a number" }).positive("Must be greater than 0").optional(),
  expiryDate: z.string().min(1, "Expiry date is required"),
  usageLimit: z.number({ error: "Usage limit is required" }).int("Must be a whole number").min(1, "Must be at least 1"),
  active: z.boolean(),
});

export type CouponFormValues = z.infer<typeof baseSchema>;

function makeSchema(existingCodes: string[], isNew: boolean) {
  return baseSchema.superRefine((v, ctx) => {
    if (existingCodes.includes(v.code)) {
      ctx.addIssue({ code: "custom", path: ["code"], message: "This coupon code already exists" });
    }
    if (v.type === "percentage" && (v.value < 1 || v.value > 90)) {
      ctx.addIssue({ code: "custom", path: ["value"], message: "Percentage must be between 1 and 90" });
    }
    if (v.type === "fixed" && !(v.value > 0)) {
      ctx.addIssue({ code: "custom", path: ["value"], message: "Fixed discount must be greater than 0" });
    }
    if (v.type === "fixed" && v.minPurchase > 0 && v.value >= v.minPurchase) {
      ctx.addIssue({ code: "custom", path: ["value"], message: "Discount must be lower than the minimum purchase" });
    }
    const expiry = new Date(`${v.expiryDate}T23:59:59`);
    if (Number.isNaN(expiry.getTime())) {
      ctx.addIssue({ code: "custom", path: ["expiryDate"], message: "Enter a valid date" });
    } else if (isNew && expiry.getTime() < Date.now()) {
      ctx.addIssue({ code: "custom", path: ["expiryDate"], message: "Expiry date must be in the future" });
    }
  });
}

const defaultExpiry = () => toDateInput(new Date(Date.now() + 30 * 86_400_000));

const optionalNumber = (v: unknown) => (v === "" || v === null || v === undefined || Number.isNaN(Number(v)) ? undefined : Number(v));

interface CouponFormModalProps {
  open: boolean;
  coupon: Coupon | null;
  onClose: () => void;
}

export function CouponFormModal({ open, coupon, onClose }: CouponFormModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title={coupon ? `Edit coupon ${coupon.code}` : "Create coupon"}
      description="Discount codes customers can apply at checkout."
    >
      <CouponForm key={coupon?.id ?? "new"} coupon={coupon} onDone={onClose} />
    </Modal>
  );
}

function CouponForm({ coupon, onDone }: { coupon: Coupon | null; onDone: () => void }) {
  const fmt = useCurrency();
  const coupons = useCouponStore((s) => s.items);
  const add = useCouponStore((s) => s.add);
  const update = useCouponStore((s) => s.update);
  const isNew = !coupon;

  const schema = useMemo(
    () => makeSchema(coupons.filter((c) => c.id !== coupon?.id).map((c) => c.code), isNew),
    [coupons, coupon, isNew],
  );

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<CouponFormValues>({
    resolver: zodResolver(schema),
    defaultValues: coupon
      ? {
          code: coupon.code,
          description: coupon.description,
          type: coupon.type,
          value: coupon.value,
          minPurchase: coupon.minPurchase,
          maxDiscount: coupon.maxDiscount ?? undefined,
          expiryDate: toDateInput(coupon.expiryDate),
          usageLimit: coupon.usageLimit,
          active: coupon.active,
        }
      : {
          code: "",
          description: "",
          type: "percentage",
          value: 10,
          minPurchase: 1999,
          maxDiscount: 1000,
          expiryDate: defaultExpiry(),
          usageLimit: 500,
          active: true,
        },
  });

  const v = useWatch({ control });
  const type = v.type ?? "percentage";

  const onSubmit = (values: CouponFormValues) => {
    const payload = {
      ...values,
      maxDiscount: values.type === "percentage" ? (values.maxDiscount ?? null) : null,
      expiryDate: new Date(`${values.expiryDate}T23:59:59`).toISOString(),
    };
    if (coupon) {
      update(coupon.id, payload);
      logActivity("coupon", `Coupon ${values.code} updated`);
      toast.success("Coupon updated", `${values.code} has been saved.`);
    } else {
      add({ ...payload, id: uid("cpn_"), usedCount: 0, createdAt: new Date().toISOString() });
      logActivity("coupon", `Coupon ${values.code} created`);
      toast.success("Coupon created", `${values.code} is ready to use.`);
    }
    onDone();
  };

  const discountText =
    type === "percentage"
      ? `${Number.isFinite(v.value) ? v.value : 0}% OFF`
      : `${fmt(Number.isFinite(v.value) ? Number(v.value) : 0)} OFF`;

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <div className="space-y-4">
        <Field
          label="Coupon code"
          htmlFor="code"
          required
          error={errors.code?.message}
          hint="Uppercase letters and numbers, 3–20 characters"
        >
          <div className="flex gap-2">
            <div className="flex-1">
              <Input
                id="code"
                placeholder="e.g. SOLE20"
                className="font-mono uppercase tracking-wider"
                error={!!errors.code}
                {...register("code", { setValueAs: (x: string) => String(x ?? "").toUpperCase().replace(/\s+/g, "") })}
              />
            </div>
            <Button
              variant="secondary"
              icon={<Wand2 className="h-4 w-4" />}
              onClick={() => setValue("code", generateCouponCode(), { shouldValidate: true, shouldDirty: true })}
            >
              Generate
            </Button>
          </div>
        </Field>

        <Field label="Description" htmlFor="description" required error={errors.description?.message}>
          <Textarea id="description" rows={2} placeholder="What is this coupon for?" error={!!errors.description} {...register("description")} />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Discount type" required>
            <Controller
              control={control}
              name="type"
              render={({ field }) => (
                <Segmented
                  className="flex w-full"
                  value={field.value}
                  onChange={field.onChange}
                  options={[
                    { value: "percentage", label: <span className="inline-flex items-center gap-1.5"><Percent className="h-3.5 w-3.5" /> Percentage</span> },
                    { value: "fixed", label: <span className="inline-flex items-center gap-1.5"><Scissors className="h-3.5 w-3.5" /> Fixed amount</span> },
                  ]}
                />
              )}
            />
          </Field>
          <Field label={type === "percentage" ? "Discount (%)" : "Discount amount (₹)"} htmlFor="value" required error={errors.value?.message}>
            <Input
              id="value"
              type="number"
              step="any"
              prefix={type === "fixed" ? "₹" : undefined}
              placeholder={type === "percentage" ? "10" : "500"}
              error={!!errors.value}
              {...register("value", { valueAsNumber: true })}
            />
          </Field>
          <Field label="Minimum purchase (₹)" htmlFor="minPurchase" required error={errors.minPurchase?.message}>
            <Input id="minPurchase" type="number" prefix="₹" error={!!errors.minPurchase} {...register("minPurchase", { valueAsNumber: true })} />
          </Field>
          <Field
            label="Maximum discount (₹)"
            htmlFor="maxDiscount"
            error={errors.maxDiscount?.message}
            hint={type === "percentage" ? "Optional cap on the discount" : "Only applies to percentage coupons"}
          >
            <Input
              id="maxDiscount"
              type="number"
              prefix="₹"
              placeholder="No limit"
              disabled={type !== "percentage"}
              error={!!errors.maxDiscount}
              {...register("maxDiscount", { setValueAs: optionalNumber })}
            />
          </Field>
          <Field label="Expiry date" htmlFor="expiryDate" required error={errors.expiryDate?.message}>
            <Input id="expiryDate" type="date" error={!!errors.expiryDate} {...register("expiryDate")} />
          </Field>
          <Field label="Usage limit" htmlFor="usageLimit" required error={errors.usageLimit?.message} hint="Total redemptions allowed">
            <Input id="usageLimit" type="number" error={!!errors.usageLimit} {...register("usageLimit", { valueAsNumber: true })} />
          </Field>
        </div>

        <div className="rounded-xl border border-line bg-bg/40 p-4">
          <Controller
            control={control}
            name="active"
            render={({ field }) => (
              <Switch checked={field.value} onChange={field.onChange} label="Active" description="Inactive coupons can't be applied at checkout." />
            )}
          />
        </div>
      </div>

      {/* Live preview */}
      <div className="space-y-4">
        <p className="text-xs font-medium uppercase tracking-wider text-subtle">Live preview</p>
        <div className="relative overflow-hidden rounded-2xl border border-accent/30 bg-[radial-gradient(120%_100%_at_100%_0%,rgba(198,255,0,0.22),transparent_60%),var(--color-card-2)] p-5">
          <span className="absolute -left-3 top-1/2 h-6 w-6 -translate-y-1/2 rounded-full bg-card" />
          <span className="absolute -right-3 top-1/2 h-6 w-6 -translate-y-1/2 rounded-full bg-card" />
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-accent">
            <Sparkles className="h-3.5 w-3.5" /> TIPTOE
          </div>
          <p className="mt-3 text-3xl font-bold tracking-tight text-fg">{discountText}</p>
          <p className="mt-1 line-clamp-2 text-xs text-muted">{v.description || "Your coupon description"}</p>
          <div className="my-4 border-t border-dashed border-line" />
          <div className="flex items-center justify-between">
            <span className="rounded-lg border border-dashed border-accent/50 bg-bg/60 px-3 py-1.5 font-mono text-sm font-semibold tracking-wider text-fg">
              {v.code || "CODE"}
            </span>
            <span className={cn("text-[11px] font-medium", v.active ? "text-success" : "text-subtle")}>
              {v.active ? "Active" : "Inactive"}
            </span>
          </div>
          <ul className="mt-4 space-y-1 text-[11px] text-subtle">
            <li>Min. order {fmt(Number.isFinite(v.minPurchase) ? Number(v.minPurchase) : 0)}</li>
            {type === "percentage" && v.maxDiscount ? <li>Max discount {fmt(Number(v.maxDiscount))}</li> : null}
            <li>Valid till {v.expiryDate ? formatDate(`${v.expiryDate}T12:00:00`) : "—"}</li>
            <li>{Number.isFinite(v.usageLimit) ? v.usageLimit : 0} uses available</li>
          </ul>
        </div>
        <div className="flex gap-2 lg:flex-col">
          <Button type="submit" className="flex-1" loading={isSubmitting}>
            {coupon ? "Save coupon" : "Create coupon"}
          </Button>
          <Button variant="ghost" className="flex-1" onClick={onDone}>
            Cancel
          </Button>
        </div>
      </div>
    </form>
  );
}
