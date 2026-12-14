"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AtSign, Clock, Contact, Globe, Link2, Mail, MapPin, Megaphone, MessageCircle, PanelBottom, Phone, PlaySquare, Share2, Users } from "lucide-react";
import type { ReactNode } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { Field, Input, Switch, Textarea } from "@/components/ui";
import { optionalUrl, phoneRule } from "@/lib/validation";
import { logActivity } from "@/store/actions";
import { useContentStore } from "@/store/settings";
import { toast } from "@/store/ui";
import type { WebsiteContent } from "@/types";
import { cn } from "@/utils/cn";
import { FormActions, SectionCard } from "../settings/shared";

function useSaver<K extends keyof WebsiteContent>(key: K, label: string) {
  const updateSection = useContentStore((s) => s.updateSection);
  return (values: WebsiteContent[K]) => {
    updateSection(key, values);
    logActivity("content", `${label} updated`);
    toast.success(`${label} saved`);
  };
}

/* ---------------- Announcement ---------------- */

const announcementSchema = z.object({
  enabled: z.boolean(),
  text: z.string().trim().min(5, "Announcement text is required").max(140, "Keep it under 140 characters"),
  link: z.string().trim().refine((v) => v === "" || v.startsWith("/") || /^https?:\/\//.test(v), "Use a path like /sale or a full URL"),
  background: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a hex colour like #C6FF00"),
});
type AnnouncementValues = z.infer<typeof announcementSchema>;

const PRESETS = ["#C6FF00", "#FFFFFF", "#111111", "#EF4444", "#3B82F6", "#F59E0B", "#8B5CF6", "#14B8A6"];

function readableText(hex: string) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return "#090B10";
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? "#090B10" : "#FFFFFF";
}

export function AnnouncementSection() {
  const saved = useContentStore((s) => s.content.announcement);
  const persist = useSaver("announcement", "Announcement bar");
  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<AnnouncementValues>({ resolver: zodResolver(announcementSchema), defaultValues: saved });
  const v = useWatch({ control });
  const bg = /^#[0-9a-f]{6}$/i.test(v.background ?? "") ? (v.background as string) : "#C6FF00";

  return (
    <SectionCard title="Announcement bar" description="A slim strip shown above the storefront header." icon={<Megaphone />}>
      <div className="mb-6 overflow-hidden rounded-xl border border-line">
        <div
          className={cn("flex items-center justify-center px-4 py-2.5 text-center text-xs font-medium transition-opacity", !v.enabled && "opacity-40")}
          style={{ background: bg, color: readableText(bg) }}
        >
          {v.text || "Your announcement text"}
          {v.link && <span className="ml-2 underline underline-offset-2">Shop now →</span>}
        </div>
        <div className="flex h-12 items-center justify-between bg-card px-4">
          <span className="text-xs font-bold tracking-[0.2em] text-fg">TIPTOE</span>
          <span className="flex gap-3 text-[11px] text-subtle">
            <span>Men</span>
            <span>Women</span>
            <span>Kids</span>
          </span>
        </div>
      </div>

      <form
        onSubmit={handleSubmit((values) => {
          persist(values);
          reset(values);
        })}
        noValidate
        className="space-y-4"
      >
        <Controller
          control={control}
          name="enabled"
          render={({ field }) => (
            <div className="rounded-xl border border-line bg-bg/40 p-4">
              <Switch checked={field.value} onChange={field.onChange} label="Show announcement bar" description="Turn off to hide the strip on all pages." />
            </div>
          )}
        />
        <Field label="Text" htmlFor="a-text" required error={errors.text?.message}>
          <Input id="a-text" error={!!errors.text} {...register("text")} />
        </Field>
        <Field label="Link" htmlFor="a-link" error={errors.link?.message} hint="Optional">
          <Input id="a-link" placeholder="/sale" error={!!errors.link} {...register("link")} />
        </Field>
        <Field label="Background colour" htmlFor="a-bg" error={errors.background?.message}>
          <div className="flex flex-wrap items-center gap-2">
            {PRESETS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setValue("background", c, { shouldDirty: true, shouldValidate: true })}
                className={cn(
                  "h-8 w-8 cursor-pointer rounded-lg border-2 transition-transform hover:scale-110",
                  bg.toLowerCase() === c.toLowerCase() ? "border-fg" : "border-line",
                )}
                style={{ background: c }}
                aria-label={`Use ${c}`}
              />
            ))}
            <input
              type="color"
              value={bg}
              onChange={(e) => setValue("background", e.target.value.toUpperCase(), { shouldDirty: true, shouldValidate: true })}
              className="h-8 w-10 cursor-pointer rounded-lg border border-line bg-transparent"
              aria-label="Custom colour"
            />
            <div className="w-32">
              <Input id="a-bg" className="font-mono uppercase" error={!!errors.background} {...register("background")} />
            </div>
          </div>
        </Field>
        <FormActions dirty={isDirty} saving={isSubmitting} onReset={() => reset(saved)} />
      </form>
    </SectionCard>
  );
}

/* ---------------- Footer ---------------- */

const footerSchema = z.object({
  about: z.string().trim().min(10, "Write a short brand description").max(300, "Keep it under 300 characters"),
  copyright: z.string().trim().min(3, "Copyright text is required").max(120),
  newsletterTitle: z.string().trim().min(2, "Newsletter title is required").max(50),
  newsletterText: z.string().trim().max(160, "Keep it under 160 characters"),
});
type FooterValues = z.infer<typeof footerSchema>;

export function FooterSection() {
  const saved = useContentStore((s) => s.content.footer);
  const persist = useSaver("footer", "Footer information");
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<FooterValues>({ resolver: zodResolver(footerSchema), defaultValues: saved });

  return (
    <SectionCard title="Footer information" description="Brand blurb, newsletter prompt and legal line." icon={<PanelBottom />}>
      <form
        onSubmit={handleSubmit((values) => {
          persist(values);
          reset(values);
        })}
        noValidate
        className="space-y-4"
      >
        <Field label="About the store" htmlFor="f-about" required error={errors.about?.message}>
          <Textarea id="f-about" rows={3} error={!!errors.about} {...register("about")} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Newsletter title" htmlFor="f-nt" required error={errors.newsletterTitle?.message}>
            <Input id="f-nt" error={!!errors.newsletterTitle} {...register("newsletterTitle")} />
          </Field>
          <Field label="Copyright" htmlFor="f-copy" required error={errors.copyright?.message}>
            <Input id="f-copy" error={!!errors.copyright} {...register("copyright")} />
          </Field>
        </div>
        <Field label="Newsletter text" htmlFor="f-ntext" error={errors.newsletterText?.message}>
          <Textarea id="f-ntext" rows={2} error={!!errors.newsletterText} {...register("newsletterText")} />
        </Field>
        <FormActions dirty={isDirty} saving={isSubmitting} onReset={() => reset(saved)} />
      </form>
    </SectionCard>
  );
}

/* ---------------- Contact ---------------- */

const contactSchema = z.object({
  email: z.string().trim().min(1, "Email is required").email("Enter a valid email"),
  phone: phoneRule,
  whatsapp: phoneRule,
  address: z.string().trim().min(10, "Enter the full address").max(200),
  hours: z.string().trim().min(3, "Business hours are required").max(80),
});
type ContactValues = z.infer<typeof contactSchema>;

export function ContactSection() {
  const saved = useContentStore((s) => s.content.contact);
  const persist = useSaver("contact", "Contact details");
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<ContactValues>({ resolver: zodResolver(contactSchema), defaultValues: saved });

  return (
    <SectionCard title="Contact details" description="Shown on the contact page and in the footer." icon={<Contact />}>
      <form
        onSubmit={handleSubmit((values) => {
          persist(values);
          reset(values);
        })}
        noValidate
        className="space-y-4"
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Support email" htmlFor="c-email" required error={errors.email?.message}>
            <Input id="c-email" type="email" leftIcon={<Mail />} error={!!errors.email} {...register("email")} />
          </Field>
          <Field label="Phone" htmlFor="c-phone" required error={errors.phone?.message}>
            <Input id="c-phone" leftIcon={<Phone />} error={!!errors.phone} {...register("phone")} />
          </Field>
          <Field label="WhatsApp" htmlFor="c-wa" required error={errors.whatsapp?.message}>
            <Input id="c-wa" leftIcon={<MessageCircle />} error={!!errors.whatsapp} {...register("whatsapp")} />
          </Field>
        </div>
        <Field label="Address" htmlFor="c-address" required error={errors.address?.message}>
          <Textarea id="c-address" rows={2} error={!!errors.address} {...register("address")} />
        </Field>
        <Field label="Business hours" htmlFor="c-hours" required error={errors.hours?.message}>
          <Input id="c-hours" leftIcon={<Clock />} error={!!errors.hours} {...register("hours")} />
        </Field>
        <div className="flex items-start gap-2 rounded-xl border border-line bg-bg/40 p-3 text-xs text-subtle">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" /> Customers see these details on order confirmation emails and the help centre.
        </div>
        <FormActions dirty={isDirty} saving={isSubmitting} onReset={() => reset(saved)} />
      </form>
    </SectionCard>
  );
}

/* ---------------- Social ---------------- */

const socialSchema = z.object({
  instagram: optionalUrl,
  facebook: optionalUrl,
  twitter: optionalUrl,
  youtube: optionalUrl,
  linkedin: optionalUrl,
});
type SocialValues = z.infer<typeof socialSchema>;

const SOCIAL_FIELDS: { key: keyof SocialValues; label: string; icon: ReactNode; placeholder: string }[] = [
  { key: "instagram", label: "Instagram", icon: <AtSign />, placeholder: "https://instagram.com/yourbrand" },
  { key: "facebook", label: "Facebook", icon: <Users />, placeholder: "https://facebook.com/yourbrand" },
  { key: "twitter", label: "X (Twitter)", icon: <Link2 />, placeholder: "https://x.com/yourbrand" },
  { key: "youtube", label: "YouTube", icon: <PlaySquare />, placeholder: "https://youtube.com/@yourbrand" },
  { key: "linkedin", label: "LinkedIn", icon: <Globe />, placeholder: "https://linkedin.com/company/yourbrand" },
];

export function SocialSection() {
  const saved = useContentStore((s) => s.content.social);
  const persist = useSaver("social", "Social media links");
  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<SocialValues>({ resolver: zodResolver(socialSchema), defaultValues: saved });
  const v = useWatch({ control });
  const connected = SOCIAL_FIELDS.filter((f) => v[f.key]).length;

  return (
    <SectionCard title="Social media links" description={`${connected} of ${SOCIAL_FIELDS.length} profiles connected · leave blank to hide`} icon={<Share2 />}>
      <form
        onSubmit={handleSubmit((values) => {
          persist(values);
          reset(values);
        })}
        noValidate
        className="space-y-4"
      >
        <div className="grid gap-4 md:grid-cols-2">
          {SOCIAL_FIELDS.map((f) => (
            <Field key={f.key} label={f.label} htmlFor={`s-${f.key}`} error={errors[f.key]?.message}>
              <Input id={`s-${f.key}`} leftIcon={f.icon} placeholder={f.placeholder} error={!!errors[f.key]} {...register(f.key)} />
            </Field>
          ))}
        </div>
        <FormActions dirty={isDirty} saving={isSubmitting} onReset={() => reset(saved)} />
      </form>
    </SectionCard>
  );
}
