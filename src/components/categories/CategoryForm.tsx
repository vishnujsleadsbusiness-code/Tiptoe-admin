"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { Button, Field, ImageUpload, Input, Switch /* , Textarea */ } from "@/components/ui"; // Textarea: description field removed
import { logActivity } from "@/store/actions";
import { useCategoryStore } from "@/store/entities";
import { toast } from "@/store/ui";
import type { Category } from "@/types";
import { uid, uniqueSlug } from "@/utils/helpers"; // was slugify (slug field hidden: the slug is made from the name)

interface CategoryFormProps {
  initial?: Category | null;
  onDone: () => void;
}

export function CategoryForm({ initial, onDone }: CategoryFormProps) {
  const categories = useCategoryStore((s) => s.items);
  const add = useCategoryStore((s) => s.add);
  const update = useCategoryStore((s) => s.update);
  // const [slugTouched, setSlugTouched] = useState(Boolean(initial)); // setter was used by the hidden slug field
  const [slugTouched] = useState(Boolean(initial));
  /** Slugs of the other categories, so a new one never repeats them. */
  const takenSlugs = useMemo(() => categories.filter((c) => c.id !== initial?.id).map((c) => c.slug), [categories, initial?.id]);

  const schema = useMemo(() => {
    const others = categories.filter((c) => c.id !== initial?.id);
    return z.object({
      name: z
        .string()
        .trim()
        .min(2, "Name must be at least 2 characters")
        .max(40, "Name must be 40 characters or less")
        .refine((v) => !others.some((c) => c.name.toLowerCase() === v.toLowerCase()), "A category with this name already exists"),
      slug: z
        .string()
        .trim()
        .min(2, "Slug is required")
        .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens only")
        .refine((v) => !others.some((c) => c.slug === v), "This slug is already in use"),
      // description: z.string().trim().min(10, "Description must be at least 10 characters").max(240, "Keep it under 240 characters"), // description field removed
      description: z.string().trim().max(240, "Keep it under 240 characters"),
      // image: z.string().min(1, "Please upload a category image"), // image is optional now
      image: z.string(),
      active: z.boolean(),
    });
  }, [categories, initial?.id]);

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
      image: initial?.image ?? "",
      active: initial?.active ?? true,
    },
  });

  const onSubmit = (v: Values) => {
    if (initial) {
      update(initial.id, { ...v, updatedAt: new Date().toISOString() });
      logActivity("product", `Category “${v.name}” updated`);
      toast.success("Category updated", `“${v.name}” has been saved.`);
    } else {
      add({ id: uid("cat_"), ...v, createdAt: new Date().toISOString() });
      logActivity("product", `Category “${v.name}” created`);
      toast.success("Category created", `“${v.name}” is now available.`);
    }
    onDone();
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-[180px_1fr]">
        <Field label="Image" error={errors.image?.message} hint="Optional" /* was required */>
          <Controller
            control={control}
            name="image"
            render={({ field }) => (
              <ImageUpload value={field.value} onChange={field.onChange} aspect="square" label="Upload" error={!!errors.image} maxSize={700} />
            )}
          />
        </Field>
        <div className="space-y-4">
          <Field label="Category name" htmlFor="cat-name" error={errors.name?.message ?? errors.slug?.message /* slug field is hidden: show its problems here */} required>
            <Input
              id="cat-name"
              placeholder="e.g. Running Shoes"
              error={!!errors.name}
              {...register("name", {
                onChange: (e) => {
                  // if (!slugTouched) setValue("slug", slugify(e.target.value), { shouldValidate: true });
                  if (!slugTouched) setValue("slug", uniqueSlug(e.target.value, takenSlugs, "category"), { shouldValidate: true });
                },
              })}
            />
          </Field>
          {/* Slug field hidden: the slug is made from the category name automatically (still saved to the API).
          <Field label="Slug" htmlFor="cat-slug" error={errors.slug?.message} hint="Used in storefront URLs" required>
            <Input
              id="cat-slug"
              prefix="/"
              placeholder="running-shoes"
              error={!!errors.slug}
              {...register("slug", { onChange: () => setSlugTouched(true) })}
            />
          </Field>
          */}
        </div>
      </div>
      {/* Description field removed (not needed).
      <Field label="Description" htmlFor="cat-desc" error={errors.description?.message} required>
        <Textarea id="cat-desc" rows={3} placeholder="Short description shown on the category page" error={!!errors.description} {...register("description")} />
      </Field>
      */}
      <div className="rounded-xl border border-line bg-bg/40 p-4">
        <Controller
          control={control}
          name="active"
          render={({ field }) => (
            <Switch checked={field.value} onChange={field.onChange} label="Active" description="Inactive categories are hidden from the storefront." />
          )}
        />
      </div>
      <div className="flex justify-end gap-2 border-t border-line pt-4">
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={isSubmitting}>
          {initial ? "Save changes" : "Create category"}
        </Button>
      </div>
    </form>
  );
}
