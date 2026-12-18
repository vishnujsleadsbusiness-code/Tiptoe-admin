"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, KeyRound, Lock, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { PasswordStrength } from "@/components/auth/ResetPasswordForm";
import { Button, Field, Input } from "@/components/ui";
import { changePasswordSchema, type ChangePasswordValues } from "@/lib/validation";
import { logActivity } from "@/store/actions";
import { useAuthStore } from "@/store/auth";
import { toast } from "@/store/ui";
// import { sleep } from "@/utils/helpers"; // no pretend delays now: the server answers
import { SectionCard } from "./shared";

export function PasswordSection() {
  const changePassword = useAuthStore((s) => s.changePassword);
  const [show, setShow] = useState(false);
  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { current: "", password: "", confirm: "" },
  });
  const password = useWatch({ control, name: "password" });

  const onSubmit = async (values: ChangePasswordValues) => {
    // await sleep(600); // was a pretend delay; the server answers now
    const res = await changePassword(values.current, values.password);
    if (!res.ok) {
      setError("current", { message: res.error ?? "Current password is incorrect." });
      return;
    }
    reset();
    logActivity("settings", "Admin password changed");
    toast.success("Password updated", "Use your new password next time you sign in.");
  };

  const eye = (
    <button type="button" onClick={() => setShow((s) => !s)} className="rounded-md p-1.5 text-subtle hover:text-fg" aria-label={show ? "Hide passwords" : "Show passwords"}>
      {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
    </button>
  );

  return (
    <SectionCard title="Password settings" description="Change the password used to sign in to the admin console." icon={<KeyRound />}>
      <div className="grid gap-8 lg:grid-cols-[1fr_260px]">
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <Field label="Current password" htmlFor="pw-current" required error={errors.current?.message}>
            <Input id="pw-current" type={show ? "text" : "password"} autoComplete="current-password" leftIcon={<Lock />} rightSlot={eye} error={!!errors.current} {...register("current")} />
          </Field>
          <Field label="New password" htmlFor="pw-new" required error={errors.password?.message}>
            <Input id="pw-new" type={show ? "text" : "password"} autoComplete="new-password" leftIcon={<Lock />} error={!!errors.password} {...register("password")} />
          </Field>
          <PasswordStrength value={password} />
          <Field label="Confirm new password" htmlFor="pw-confirm" required error={errors.confirm?.message}>
            <Input id="pw-confirm" type={show ? "text" : "password"} autoComplete="new-password" leftIcon={<Lock />} error={!!errors.confirm} {...register("confirm")} />
          </Field>
          <div className="flex justify-end gap-2 border-t border-line pt-5">
            <Button variant="ghost" onClick={() => reset()} disabled={isSubmitting}>
              Clear
            </Button>
            <Button type="submit" loading={isSubmitting}>
              Update password
            </Button>
          </div>
        </form>
        <div className="h-fit rounded-2xl border border-line bg-bg/40 p-4">
          <p className="flex items-center gap-2 text-sm font-medium text-fg">
            <ShieldCheck className="h-4 w-4 text-accent" /> Password requirements
          </p>
          <ul className="mt-3 space-y-1.5 text-xs text-muted">
            {[
              [password.length >= 8, "At least 8 characters"],
              [/[A-Z]/.test(password), "One uppercase letter"],
              [/[a-z]/.test(password), "One lowercase letter"],
              [/[0-9]/.test(password), "One number"],
              [/[^A-Za-z0-9]/.test(password), "One symbol"],
            ].map(([ok, label]) => (
              <li key={String(label)} className={ok ? "text-accent" : undefined}>
                {ok ? "✓" : "•"} {label}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-[11px] leading-relaxed text-subtle">The password is checked and stored (encrypted) on the server.</p>
          {/* was: Demo only: the password is stored in this browser&apos;s LocalStorage. */}
        </div>
      </div>
    </SectionCard>
  );
}
