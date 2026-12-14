"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, LayoutTemplate } from "lucide-react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { Field, ImageUpload, Img, Input, Textarea } from "@/components/ui";
import { urlOrPathRule } from "@/lib/validation";
import { logActivity } from "@/store/actions";
import { useContentStore } from "@/store/settings";
import { toast } from "@/store/ui";
import { FormActions, SectionCard } from "../settings/shared";

const schema = z.object({
  eyebrow: z.string().trim().max(40, "Keep it under 40 characters"),
  title: z.string().trim().min(3, "Headline is required").max(70, "Keep the headline under 70 characters"),
  subtitle: z.string().trim().max(180, "Keep it under 180 characters"),
  ctaLabel: z.string().trim().min(2, "Primary button label is required").max(24),
  ctaLink: urlOrPathRule,
  secondaryLabel: z.string().trim().max(24),
  secondaryLink: z.string().trim(),
  image: z.string().min(1, "Hero image is required"),
});
type HeroValues = z.infer<typeof schema>;

export function HeroSection() {
  const hero = useContentStore((s) => s.content.hero);
  const updateSection = useContentStore((s) => s.updateSection);
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<HeroValues>({ resolver: zodResolver(schema), defaultValues: hero });
  const v = useWatch({ control });

  const onSubmit = (values: HeroValues) => {
    updateSection("hero", values);
    reset(values);
    logActivity("content", "Homepage hero content updated");
    toast.success("Hero section saved", "The storefront hero has been updated.");
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_1.1fr]">
      <SectionCard title="Homepage hero" description="The first thing customers see on the homepage." icon={<LayoutTemplate />}>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <Field label="Eyebrow text" htmlFor="h-eyebrow" error={errors.eyebrow?.message}>
            <Input id="h-eyebrow" placeholder="New Season Drop" error={!!errors.eyebrow} {...register("eyebrow")} />
          </Field>
          <Field label="Headline" htmlFor="h-title" required error={errors.title?.message}>
            <Input id="h-title" error={!!errors.title} {...register("title")} />
          </Field>
          <Field label="Subheadline" htmlFor="h-sub" error={errors.subtitle?.message}>
            <Textarea id="h-sub" rows={2} error={!!errors.subtitle} {...register("subtitle")} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Primary button label" htmlFor="h-cta" required error={errors.ctaLabel?.message}>
              <Input id="h-cta" error={!!errors.ctaLabel} {...register("ctaLabel")} />
            </Field>
            <Field label="Primary button link" htmlFor="h-cta-link" required error={errors.ctaLink?.message}>
              <Input id="h-cta-link" placeholder="/shop" error={!!errors.ctaLink} {...register("ctaLink")} />
            </Field>
            <Field label="Secondary button label" htmlFor="h-sec" error={errors.secondaryLabel?.message}>
              <Input id="h-sec" placeholder="Optional" error={!!errors.secondaryLabel} {...register("secondaryLabel")} />
            </Field>
            <Field label="Secondary button link" htmlFor="h-sec-link" error={errors.secondaryLink?.message}>
              <Input id="h-sec-link" placeholder="/3d-studio" error={!!errors.secondaryLink} {...register("secondaryLink")} />
            </Field>
          </div>
          <Field label="Hero image" required error={errors.image?.message} hint="Wide image, 1600 × 600 recommended">
            <Controller
              control={control}
              name="image"
              render={({ field }) => <ImageUpload value={field.value} onChange={field.onChange} aspect="wide" maxSize={1600} error={!!errors.image} />}
            />
          </Field>
          <FormActions dirty={isDirty} saving={isSubmitting} onReset={() => reset(hero)} />
        </form>
      </SectionCard>

      <div className="xl:sticky xl:top-24 xl:self-start">
        <p className="mb-3 text-xs font-medium uppercase tracking-wider text-subtle">Storefront preview</p>
        <div className="overflow-hidden rounded-2xl border border-line bg-bg">
          <div className="flex items-center gap-1.5 border-b border-line bg-card px-4 py-2.5">
            <span className="h-2.5 w-2.5 rounded-full bg-danger/70" />
            <span className="h-2.5 w-2.5 rounded-full bg-warning/70" />
            <span className="h-2.5 w-2.5 rounded-full bg-success/70" />
            <span className="ml-3 flex-1 truncate rounded-md bg-bg px-3 py-1 text-[11px] text-subtle">tiptoe.com</span>
          </div>
          <div className="relative aspect-[16/10] sm:aspect-[16/8]">
            <Img src={v.image} alt="Hero" className="absolute inset-0 h-full w-full" />
            <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/45 to-transparent" />
            <div className="absolute inset-y-0 left-0 flex w-2/3 flex-col justify-center px-[6%]">
              {v.eyebrow && <span className="text-[10px] font-semibold uppercase tracking-[0.25em] text-accent">{v.eyebrow}</span>}
              <h2 className="mt-2 text-2xl font-bold leading-[1.05] tracking-tight text-white sm:text-4xl">{v.title || "Your headline"}</h2>
              {v.subtitle && <p className="mt-3 line-clamp-3 text-xs text-white/70 sm:text-sm">{v.subtitle}</p>}
              <div className="mt-5 flex flex-wrap gap-2">
                {v.ctaLabel && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-xs font-semibold text-accent-fg">
                    {v.ctaLabel} <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                )}
                {v.secondaryLabel && (
                  <span className="inline-flex items-center rounded-full border border-white/30 px-4 py-2 text-xs font-semibold text-white">{v.secondaryLabel}</span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
