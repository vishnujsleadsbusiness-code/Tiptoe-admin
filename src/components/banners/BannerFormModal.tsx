"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Monitor, Smartphone } from "lucide-react";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { Button, Field, ImageUpload, Input, Modal, Switch, Textarea } from "@/components/ui";
import { urlOrPathRule } from "@/lib/validation";
import { logActivity } from "@/store/actions";
import { useBannerStore } from "@/store/entities";
import { toast } from "@/store/ui";
import type { Banner } from "@/types";
import { uid } from "@/utils/helpers";
import { Segmented } from "../settings/shared";
import { BannerPreview } from "./BannerPreview";

const schema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(60, "Keep the title under 60 characters"),
  subtitle: z.string().trim().max(40, "Keep the subtitle under 40 characters"),
  description: z.string().trim().max(200, "Keep the description under 200 characters"),
  buttonLabel: z.string().trim().min(2, "Button label is required").max(24, "Keep it under 24 characters"),
  buttonLink: urlOrPathRule,
  desktopImage: z.string().min(1, "Desktop image is required"),
  mobileImage: z.string().min(1, "Mobile image is required"),
  active: z.boolean(),
  order: z.number({ error: "Display order is required" }).int("Must be a whole number").min(1, "Must be 1 or higher"),
});
type BannerValues = z.infer<typeof schema>;

interface Props {
  open: boolean;
  banner: Banner | null;
  nextOrder: number;
  onClose: () => void;
}

export function BannerFormModal({ open, banner, nextOrder, onClose }: Props) {
  return (
    <Modal open={open} onClose={onClose} size="xl" title={banner ? "Edit banner" : "Add banner"} description="Homepage hero slides shown on the storefront.">
      <BannerForm key={banner?.id ?? "new"} banner={banner} nextOrder={nextOrder} onDone={onClose} />
    </Modal>
  );
}

function BannerForm({ banner, nextOrder, onDone }: { banner: Banner | null; nextOrder: number; onDone: () => void }) {
  const add = useBannerStore((s) => s.add);
  const update = useBannerStore((s) => s.update);
  const [mode, setMode] = useState<"desktop" | "mobile">("desktop");

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<BannerValues>({
    resolver: zodResolver(schema),
    defaultValues: banner
      ? {
          title: banner.title,
          subtitle: banner.subtitle,
          description: banner.description,
          buttonLabel: banner.buttonLabel,
          buttonLink: banner.buttonLink,
          desktopImage: banner.desktopImage,
          mobileImage: banner.mobileImage,
          active: banner.active,
          order: banner.order,
        }
      : {
          title: "",
          subtitle: "",
          description: "",
          buttonLabel: "Shop Now",
          buttonLink: "/shop",
          desktopImage: "",
          mobileImage: "",
          active: true,
          order: nextOrder,
        },
  });
  const v = useWatch({ control });

  const onSubmit = (values: BannerValues) => {
    if (banner) {
      update(banner.id, values);
      logActivity("content", `Banner “${values.title}” updated`);
      toast.success("Banner updated", values.title);
    } else {
      add({ ...values, id: uid("bnr_"), createdAt: new Date().toISOString() });
      logActivity("content", `Banner “${values.title}” created`);
      toast.success("Banner created", values.title);
    }
    onDone();
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">
      {/* Preview */}
      <div className="rounded-2xl border border-line bg-bg/40 p-4">
        <div className="mb-3 flex items-center justify-between">
          <p className="text-xs font-medium uppercase tracking-wider text-subtle">Live preview</p>
          <Segmented
            value={mode}
            onChange={setMode}
            options={[
              { value: "desktop", label: <span className="inline-flex items-center gap-1.5"><Monitor className="h-3.5 w-3.5" /> Desktop</span> },
              { value: "mobile", label: <span className="inline-flex items-center gap-1.5"><Smartphone className="h-3.5 w-3.5" /> Mobile</span> },
            ]}
          />
        </div>
        <BannerPreview
          mode={mode}
          title={v.title}
          subtitle={v.subtitle}
          description={v.description}
          buttonLabel={v.buttonLabel}
          desktopImage={v.desktopImage}
          mobileImage={v.mobileImage}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <Field label="Title" htmlFor="b-title" required error={errors.title?.message}>
            <Input id="b-title" placeholder="Run The Future" error={!!errors.title} {...register("title")} />
          </Field>
          <Field label="Subtitle" htmlFor="b-subtitle" error={errors.subtitle?.message} hint="Small eyebrow text above the title">
            <Input id="b-subtitle" placeholder="New Arrival" error={!!errors.subtitle} {...register("subtitle")} />
          </Field>
          <Field label="Description" htmlFor="b-desc" error={errors.description?.message}>
            <Textarea id="b-desc" rows={3} placeholder="Short supporting copy" error={!!errors.description} {...register("description")} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Button label" htmlFor="b-btn" required error={errors.buttonLabel?.message}>
              <Input id="b-btn" error={!!errors.buttonLabel} {...register("buttonLabel")} />
            </Field>
            <Field label="Button link" htmlFor="b-link" required error={errors.buttonLink?.message}>
              <Input id="b-link" placeholder="/collections/running" error={!!errors.buttonLink} {...register("buttonLink")} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Display order" htmlFor="b-order" required error={errors.order?.message} hint="Lower numbers show first">
              <Input id="b-order" type="number" min={1} error={!!errors.order} {...register("order", { valueAsNumber: true })} />
            </Field>
            <div className="flex items-end">
              <div className="w-full rounded-xl border border-line bg-bg/40 px-4 py-2.5">
                <Controller
                  control={control}
                  name="active"
                  render={({ field }) => <Switch checked={field.value} onChange={field.onChange} label="Active" size="sm" />}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-[1fr_160px] lg:grid-cols-1 xl:grid-cols-[1fr_150px]">
          <Field label="Desktop image" required error={errors.desktopImage?.message} hint="Recommended 1600 × 600">
            <Controller
              control={control}
              name="desktopImage"
              render={({ field }) => (
                <ImageUpload value={field.value} onChange={field.onChange} aspect="wide" maxSize={1600} label="Upload desktop banner" error={!!errors.desktopImage} />
              )}
            />
          </Field>
          <Field label="Mobile image" required error={errors.mobileImage?.message} hint="600 × 800">
            <Controller
              control={control}
              name="mobileImage"
              render={({ field }) => (
                <ImageUpload value={field.value} onChange={field.onChange} aspect="portrait" maxSize={800} label="Upload mobile" hint="JPG / PNG" error={!!errors.mobileImage} />
              )}
            />
          </Field>
        </div>
      </div>

      <div className="flex justify-end gap-2 border-t border-line pt-5">
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={isSubmitting}>
          {banner ? "Save banner" : "Create banner"}
        </Button>
      </div>
    </form>
  );
}
