"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ExternalLink, Images, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { Badge, Button, ConfirmDialog, EmptyState, Field, ImageUpload, Img, Input, Modal, Switch, Textarea } from "@/components/ui";
import { urlOrPathRule } from "@/lib/validation";
import { logActivity } from "@/store/actions";
import { useContentStore } from "@/store/settings";
import { toast } from "@/store/ui";
import type { PromoBlock } from "@/types";
import { cn } from "@/utils/cn";
import { uid } from "@/utils/helpers";
import { SectionCard } from "../settings/shared";

const schema = z.object({
  title: z.string().trim().min(2, "Title is required").max(40, "Keep it under 40 characters"),
  text: z.string().trim().min(2, "Supporting text is required").max(120, "Keep it under 120 characters"),
  link: urlOrPathRule,
  image: z.string().min(1, "Image is required"),
  active: z.boolean(),
});
type PromoValues = z.infer<typeof schema>;

export function PromosSection() {
  const promos = useContentStore((s) => s.content.promos);
  const updateSection = useContentStore((s) => s.updateSection);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PromoBlock | null>(null);
  const [deleting, setDeleting] = useState<PromoBlock | null>(null);

  const save = (next: PromoBlock[]) => updateSection("promos", next);

  const toggle = (p: PromoBlock) => {
    save(promos.map((x) => (x.id === p.id ? { ...x, active: !x.active } : x)));
    logActivity("content", `Promotion “${p.title}” ${p.active ? "hidden" : "published"}`);
    toast.success(p.active ? "Promotion hidden" : "Promotion published", p.title);
  };

  return (
    <SectionCard
      title="Promotional banners"
      description="Smaller promo tiles displayed below the hero section."
      icon={<Images />}
      action={
        <Button
          size="sm"
          icon={<Plus className="h-3.5 w-3.5" />}
          onClick={() => {
            setEditing(null);
            setOpen(true);
          }}
        >
          Add promotion
        </Button>
      }
    >
      {promos.length === 0 ? (
        <EmptyState icon={<Images />} title="No promotions" description="Add a promo tile to highlight a sale or campaign." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {promos.map((p) => (
            <div key={p.id} className={cn("overflow-hidden rounded-xl border border-line bg-bg/40", !p.active && "opacity-70")}>
              <div className="relative aspect-[16/9]">
                <Img src={p.image} alt={p.title} className="h-full w-full" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
                <div className="absolute inset-x-4 bottom-3">
                  <p className="text-lg font-bold text-white">{p.title}</p>
                  <p className="line-clamp-1 text-xs text-white/70">{p.text}</p>
                </div>
                <Badge tone={p.active ? "success" : "neutral"} dot className="absolute right-3 top-3 bg-black/50 backdrop-blur">
                  {p.active ? "Live" : "Hidden"}
                </Badge>
              </div>
              <div className="flex items-center justify-between gap-2 p-3">
                <span className="flex min-w-0 items-center gap-1 truncate text-xs text-subtle">
                  <ExternalLink className="h-3 w-3 shrink-0" /> {p.link}
                </span>
                <div className="flex shrink-0 items-center gap-1">
                  <Switch size="sm" checked={p.active} onChange={() => toggle(p)} />
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Edit promotion"
                    onClick={() => {
                      setEditing(p);
                      setOpen(true);
                    }}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button variant="ghost" size="icon-sm" className="hover:text-danger" aria-label="Delete promotion" onClick={() => setDeleting(p)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} size="lg" title={editing ? "Edit promotion" : "Add promotion"}>
        <PromoForm
          key={editing?.id ?? "new"}
          promo={editing}
          onCancel={() => setOpen(false)}
          onSubmit={(values) => {
            if (editing) {
              save(promos.map((x) => (x.id === editing.id ? { ...x, ...values } : x)));
              logActivity("content", `Promotion “${values.title}” updated`);
              toast.success("Promotion updated", values.title);
            } else {
              save([...promos, { ...values, id: uid("promo_") }]);
              logActivity("content", `Promotion “${values.title}” added`);
              toast.success("Promotion added", values.title);
            }
            setOpen(false);
          }}
        />
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleting) return;
          save(promos.filter((x) => x.id !== deleting.id));
          logActivity("content", `Promotion “${deleting.title}” deleted`);
          toast.success("Promotion deleted", deleting.title);
          setDeleting(null);
        }}
        title="Delete this promotion?"
        description={`“${deleting?.title ?? ""}” will be removed from the homepage.`}
      />
    </SectionCard>
  );
}

function PromoForm({ promo, onSubmit, onCancel }: { promo: PromoBlock | null; onSubmit: (v: PromoValues) => void; onCancel: () => void }) {
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<PromoValues>({
    resolver: zodResolver(schema),
    defaultValues: promo
      ? { title: promo.title, text: promo.text, link: promo.link, image: promo.image, active: promo.active }
      : { title: "", text: "", link: "/sale", image: "", active: true },
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-5 sm:grid-cols-[1fr_220px]">
      <div className="space-y-4">
        <Field label="Title" htmlFor="p-title" required error={errors.title?.message}>
          <Input id="p-title" placeholder="Up to 40% Off" error={!!errors.title} {...register("title")} />
        </Field>
        <Field label="Supporting text" htmlFor="p-text" required error={errors.text?.message}>
          <Textarea id="p-text" rows={2} error={!!errors.text} {...register("text")} />
        </Field>
        <Field label="Link" htmlFor="p-link" required error={errors.link?.message}>
          <Input id="p-link" placeholder="/sale" error={!!errors.link} {...register("link")} />
        </Field>
        <Controller
          control={control}
          name="active"
          render={({ field }) => <Switch checked={field.value} onChange={field.onChange} label="Published" description="Show this tile on the storefront" />}
        />
      </div>
      <Field label="Image" required error={errors.image?.message}>
        <Controller
          control={control}
          name="image"
          render={({ field }) => <ImageUpload value={field.value} onChange={field.onChange} aspect="square" error={!!errors.image} />}
        />
      </Field>
      <div className="flex justify-end gap-2 border-t border-line pt-4 sm:col-span-2">
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit">{promo ? "Save promotion" : "Add promotion"}</Button>
      </div>
    </form>
  );
}
