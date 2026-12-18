"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, CheckCircle2, Eye, EyeOff, KeyRound, Lock } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Button, ButtonLink, Field, Input } from "@/components/ui";
import { resetSchema, type ResetValues } from "@/lib/validation";
import { logActivity } from "@/store/actions";
import { useAuthStore } from "@/store/auth";
import { toast } from "@/store/ui";
import { cn } from "@/utils/cn";
// import { sleep } from "@/utils/helpers"; // no pretend delays now: the server answers
import { AuthLayout } from "./AuthLayout";

export function PasswordStrength({ value }: { value: string }) {
  const checks = [value.length >= 8, /[A-Z]/.test(value), /[a-z]/.test(value), /[0-9]/.test(value), /[^A-Za-z0-9]/.test(value)];
  const score = checks.filter(Boolean).length;
  const label = ["Too weak", "Weak", "Fair", "Good", "Strong", "Excellent"][score];
  const color = score <= 2 ? "bg-danger" : score === 3 ? "bg-warning" : score === 4 ? "bg-info" : "bg-accent";
  return (
    <div className="space-y-1.5">
      <div className="flex gap-1">
        {Array.from({ length: 5 }, (_, i) => (
          <span key={i} className={cn("h-1 flex-1 rounded-full transition-colors", i < score ? color : "bg-card-2")} />
        ))}
      </div>
      <p className="text-[11px] text-subtle">
        Strength: <span className="text-muted">{value ? label : "—"}</span>
      </p>
    </div>
  );
}

export function ResetPasswordForm() {
  const params = useSearchParams();
  const resetPassword = useAuthStore((s) => s.resetPassword);
  const [show, setShow] = useState(false);
  const [done, setDone] = useState(false);
  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ResetValues>({
    resolver: zodResolver(resetSchema),
    defaultValues: { token: params.get("token") ?? "", password: "", confirm: "" },
  });
  const passwordValue = useWatch({ control, name: "password" });

  const onSubmit = async (v: ResetValues) => {
    // await sleep(700); // was a pretend delay; the server answers now
    const res = await resetPassword(v.token.trim().toUpperCase(), v.password);
    if (!res.ok) {
      setError("token", { message: res.error });
      return;
    }
    logActivity("auth", "Admin password reset via recovery flow");
    toast.success("Password updated", "Sign in with your new password.");
    setDone(true);
  };

  const eye = (
    <button type="button" onClick={() => setShow((s) => !s)} className="rounded-md p-1.5 text-subtle hover:text-fg" aria-label={show ? "Hide password" : "Show password"}>
      {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
    </button>
  );

  return (
    <AuthLayout>
      <Link href="/login" className="mb-8 inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-accent">
        <ArrowLeft className="h-4 w-4" /> Back to sign in
      </Link>
      {done ? (
        <div>
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent/10 text-accent">
            <CheckCircle2 className="h-6 w-6" />
          </span>
          <h1 className="mt-5 text-3xl font-semibold tracking-tight text-fg">Password reset</h1>
          <p className="mt-2 text-sm text-muted">Your password has been updated. You can now sign in with it.</p>
          <ButtonLink href="/login" size="lg" className="mt-8 w-full">
            Go to sign in
          </ButtonLink>
        </div>
      ) : (
        <>
          <h1 className="text-3xl font-semibold tracking-tight text-fg">Set a new password</h1>
          <p className="mt-2 text-sm text-muted">Choose a strong password you haven&apos;t used before.</p>
          <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-5" noValidate>
            <Field label="Reset code" htmlFor="token" error={errors.token?.message} hint="From the forgot password step" required>
              <Input id="token" placeholder="e.g. 7KD2PQ9X" leftIcon={<KeyRound />} className="font-mono uppercase" error={!!errors.token} {...register("token")} />
            </Field>
            <Field label="New password" htmlFor="password" error={errors.password?.message} required>
              <Input id="password" type={show ? "text" : "password"} leftIcon={<Lock />} rightSlot={eye} error={!!errors.password} {...register("password")} />
            </Field>
            <PasswordStrength value={passwordValue} />
            <Field label="Confirm password" htmlFor="confirm" error={errors.confirm?.message} required>
              <Input id="confirm" type={show ? "text" : "password"} leftIcon={<Lock />} error={!!errors.confirm} {...register("confirm")} />
            </Field>
            <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
              Reset password
            </Button>
          </form>
        </>
      )}
    </AuthLayout>
  );
}
