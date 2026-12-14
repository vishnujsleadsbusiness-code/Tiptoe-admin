"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Mail, Phone, Store, UserRound } from "lucide-react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { Avatar, Field, ImageUpload, Input, Textarea } from "@/components/ui";
import { phoneRule } from "@/lib/validation";
import { logActivity } from "@/store/actions";
import { useAuthStore } from "@/store/auth";
import { useSettingsStore } from "@/store/settings";
import { toast } from "@/store/ui";
import { formatDate } from "@/utils/format";
import { FormActions, SectionCard } from "./shared";

/* ---------------- Store information ---------------- */

const storeSchema = z.object({
  name: z.string().trim().min(2, "Store name is required").max(40),
  tagline: z.string().trim().max(80, "Keep it under 80 characters"),
  email: z.string().trim().min(1, "Email is required").email("Enter a valid email"),
  phone: phoneRule,
  address: z.string().trim().min(10, "Enter the full registered address").max(240),
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, "Enter a valid 15-character GSTIN (e.g. 29ABCDE1234F1Z5)"),
  logo: z.string(),
});
type StoreValues = z.infer<typeof storeSchema>;

export function StoreSection() {
  const saved = useSettingsStore((s) => s.settings.store);
  const updateSection = useSettingsStore((s) => s.updateSection);
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<StoreValues>({ resolver: zodResolver(storeSchema), defaultValues: saved });

  const onSubmit = (values: StoreValues) => {
    updateSection("store", values);
    reset(values);
    logActivity("settings", "Store information updated");
    toast.success("Store information saved");
  };

  return (
    <SectionCard title="Store information" description="Your business details used on invoices and the storefront." icon={<Store />}>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-6 md:grid-cols-[180px_1fr]">
        <Field label="Store logo" hint="Square, PNG or SVG">
          <Controller
            control={control}
            name="logo"
            render={({ field }) => <ImageUpload value={field.value} onChange={field.onChange} aspect="square" maxSize={400} label="Upload logo" hint="PNG/SVG" className="max-w-48 lg:max-w-none" />}
          />
        </Field>
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Store name" htmlFor="st-name" required error={errors.name?.message}>
              <Input id="st-name" error={!!errors.name} {...register("name")} />
            </Field>
            <Field label="Tagline" htmlFor="st-tag" error={errors.tagline?.message}>
              <Input id="st-tag" error={!!errors.tagline} {...register("tagline")} />
            </Field>
            <Field label="Business email" htmlFor="st-email" required error={errors.email?.message}>
              <Input id="st-email" type="email" leftIcon={<Mail />} error={!!errors.email} {...register("email")} />
            </Field>
            <Field label="Business phone" htmlFor="st-phone" required error={errors.phone?.message}>
              <Input id="st-phone" leftIcon={<Phone />} error={!!errors.phone} {...register("phone")} />
            </Field>
          </div>
          <Field label="Registered address" htmlFor="st-address" required error={errors.address?.message}>
            <Textarea id="st-address" rows={2} error={!!errors.address} {...register("address")} />
          </Field>
          <Field label="GSTIN" htmlFor="st-gst" required error={errors.gstin?.message} hint="Shown on tax invoices">
            <Input id="st-gst" className="font-mono uppercase" error={!!errors.gstin} {...register("gstin")} />
          </Field>
        </div>
        <div className="md:col-span-2">
          <FormActions dirty={isDirty} saving={isSubmitting} onReset={() => reset(saved)} />
        </div>
      </form>
    </SectionCard>
  );
}

/* ---------------- Admin profile ---------------- */

const profileSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(50),
  email: z.string().trim().min(1, "Email is required").email("Enter a valid email"),
  phone: phoneRule,
  role: z.string().trim().min(2, "Role is required").max(40),
  avatar: z.string(),
});
type ProfileValues = z.infer<typeof profileSchema>;

export function ProfileSection() {
  const saved = useSettingsStore((s) => s.settings.profile);
  const updateSection = useSettingsStore((s) => s.updateSection);
  const updateUser = useAuthStore((s) => s.updateUser);
  const lastLoginAt = useAuthStore((s) => s.lastLoginAt);
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<ProfileValues>({ resolver: zodResolver(profileSchema), defaultValues: saved });
  const v = useWatch({ control });

  const onSubmit = (values: ProfileValues) => {
    updateSection("profile", values);
    updateUser({ name: values.name, email: values.email, role: values.role });
    reset(values);
    logActivity("settings", "Admin profile updated");
    toast.success("Profile saved", values.email !== saved.email ? "Use your new email the next time you sign in." : undefined);
  };

  return (
    <SectionCard title="Admin profile" description="Your personal details. The email here is also your sign-in email." icon={<UserRound />}>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-6 md:grid-cols-[180px_1fr]">
        <div className="space-y-3">
          <Controller
            control={control}
            name="avatar"
            render={({ field }) => <ImageUpload value={field.value} onChange={field.onChange} aspect="square" maxSize={400} label="Upload photo" hint="JPG/PNG" className="max-w-48 lg:max-w-none" />}
          />
          <div className="flex items-center gap-3 rounded-xl border border-line bg-bg/40 p-3">
            <Avatar name={v.name || "Admin"} src={v.avatar || undefined} size={36} />
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-fg">{v.name || "Admin"}</p>
              <p className="truncate text-[11px] text-subtle">{v.role}</p>
            </div>
          </div>
        </div>
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" htmlFor="pf-name" required error={errors.name?.message}>
              <Input id="pf-name" error={!!errors.name} {...register("name")} />
            </Field>
            <Field label="Role" htmlFor="pf-role" required error={errors.role?.message}>
              <Input id="pf-role" error={!!errors.role} {...register("role")} />
            </Field>
            <Field label="Email" htmlFor="pf-email" required error={errors.email?.message}>
              <Input id="pf-email" type="email" leftIcon={<Mail />} error={!!errors.email} {...register("email")} />
            </Field>
            <Field label="Phone" htmlFor="pf-phone" required error={errors.phone?.message}>
              <Input id="pf-phone" leftIcon={<Phone />} error={!!errors.phone} {...register("phone")} />
            </Field>
          </div>
          <p className="text-xs text-subtle">Last sign-in: {lastLoginAt ? formatDate(lastLoginAt, true) : "—"}</p>
        </div>
        <div className="md:col-span-2">
          <FormActions dirty={isDirty} saving={isSubmitting} onReset={() => reset(saved)} />
        </div>
      </form>
    </SectionCard>
  );
}
