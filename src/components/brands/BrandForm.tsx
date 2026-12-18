"use client";

import { zodResolver } from "@hookform/resolvers/zod";
// import { Globe } from "lucide-react"; // Globe: only the hidden Website field used it
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { Button, Field, ImageUpload, Input, Select, Switch /* , Textarea */ } from "@/components/ui"; // Textarea: description field removed
import { optionalUrl } from "@/lib/validation";
import { logActivity } from "@/store/actions";
import { useBrandStore } from "@/store/entities";
import { toast } from "@/store/ui";
import type { Brand } from "@/types";
import { uid, uniqueSlug } from "@/utils/helpers"; // was slugify (slug field hidden: the slug is made from the name)

export const BRAND_COUNTRIES = ["India", "USA", "UK", "Italy", "Germany", "Japan", "Canada", "France", "Spain", "China", "Vietnam", "Other"];

interface BrandFormProps {
  initial?: Brand | null;
  onDone: () => void;
}

export function BrandForm({ initial, onDone }: BrandFormProps) {
  const brands = useBrandStore((s) => s.items);
  const add = useBrandStore((s) => s.add);
  const update = useBrandStore((s) => s.update);
  // const [slugTouched, setSlugTouched] = useState(Boolean(initial)); // setter was used by the hidden slug field
  const [slugTouched] = useState(Boolean(initial));
  /** Slugs of the other brands, so a new one never repeats them. */
  const takenSlugs = useMemo(() => brands.filter((b) => b.id !== initial?.id).map((b) => b.slug), [brands, initial?.id]);

  const schema = useMemo(() => {
    const others = brands.filter((b) => b.id !== initial?.id);
    return z.object({
      name: z
        .string()
        .trim()
        .min(2, "Name must be at least 2 characters")
        .max(40, "Name must be 40 characters or less")
        .refine((v) => !others.some((b) => b.name.toLowerCase() === v.toLowerCase()), "A brand with this name already exists"),
      slug: z
        .string()
        .trim()
        .min(2, "Slug is required")
        .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens only")
        .refine((v) => !others.some((b) => b.slug === v), "This slug is already in use"),
      // description: z.string().trim().min(10, "Description must be at least 10 characters").max(240, "Keep it under 240 characters"), // description field removed
      description: z.string().trim().max(240, "Keep it under 240 characters"),
      // logo: z.string().min(1, "Please upload a brand logo"), // logo is optional now
      logo: z.string(),
      website: optionalUrl,
      country: z.string().min(1, "Select a country"),
      active: z.boolean(),
    });
  }, [brands, initial?.id]);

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
      name: initial?.name ?? "",
      slug: initial?.slug ?? "",
      description: initial?.description ?? "",
      logo: initial?.logo ?? "",
      website: initial?.website ?? "",
      country: initial?.country ?? "India",
      active: initial?.active ?? true,
    },
  });

  const onSubmit = (v: Values) => {
    if (initial) {
      update(initial.id, { ...v, updatedAt: new Date().toISOString() });
      logActivity("product", `Brand “${v.name}” updated`);
      toast.success("Brand updated", `“${v.name}” has been saved.`);
    } else {
      add({ id: uid("brand_"), ...v, createdAt: new Date().toISOString() });
      logActivity("product", `Brand “${v.name}” created`);
      toast.success("Brand created", `“${v.name}” is ready for products.`);
    }
    onDone();
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-[160px_1fr]">
        <Field label="Logo" error={errors.logo?.message} hint="Optional" /* was required */>
          <Controller
            control={control}
            name="logo"
            render={({ field }) => (
              <ImageUpload value={field.value} onChange={field.onChange} aspect="square" label="Upload logo" hint="Square, SVG/PNG" error={!!errors.logo} maxSize={400} />
            )}
          />
        </Field>
        <div className="space-y-4">
          <Field label="Brand name" htmlFor="brand-name" error={errors.name?.message ?? errors.slug?.message /* slug field is hidden: show its problems here */} required>
            <Input
              id="brand-name"
              placeholder="e.g. Stride Lab"
              error={!!errors.name}
              {...register("name", {
                onChange: (e) => {
                  // if (!slugTouched) setValue("slug", slugify(e.target.value), { shouldValidate: true });
                  if (!slugTouched) setValue("slug", uniqueSlug(e.target.value, takenSlugs, "brand"), { shouldValidate: true });
                },
              })}
            />
          </Field>
          {/* Slug field hidden: the slug is made from the brand name automatically (still saved to the API).
          <Field label="Slug" htmlFor="brand-slug" error={errors.slug?.message} required>
            <Input id="brand-slug" prefix="/" placeholder="stride-lab" error={!!errors.slug} {...register("slug", { onChange: () => setSlugTouched(true) })} />
          </Field>
          */}
        </div>
      </div>
      {/* Description field removed (not needed).
      <Field label="Description" htmlFor="brand-desc" error={errors.description?.message} required>
        <Textarea id="brand-desc" rows={3} placeholder="What makes this brand special?" error={!!errors.description} {...register("description")} />
      </Field>
      */}
      <div className="grid gap-4 sm:grid-cols-2">
        {/* Website field hidden (optional; existing values are kept and still saved).
        <Field label="Website" htmlFor="brand-web" error={errors.website?.message} hint="Optional">
          <Input id="brand-web" placeholder="https://brand.com" leftIcon={<Globe />} error={!!errors.website} {...register("website")} />
        </Field>
        */}
        <Field label="Country of origin" htmlFor="brand-country" error={errors.country?.message} required>
          <Select id="brand-country" error={!!errors.country} options={BRAND_COUNTRIES.map((c) => ({ label: c, value: c }))} {...register("country")} />
        </Field>
      </div>
      <div className="rounded-xl border border-line bg-bg/40 p-4">
        <Controller
          control={control}
          name="active"
          render={({ field }) => (
            <Switch checked={field.value} onChange={field.onChange} label="Active" description="Inactive brands are hidden from storefront filters." />
          )}
        />
      </div>
      <div className="flex justify-end gap-2 border-t border-line pt-4">
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={isSubmitting}>
          {initial ? "Save changes" : "Create brand"}
        </Button>
      </div>
    </form>
  );
}
