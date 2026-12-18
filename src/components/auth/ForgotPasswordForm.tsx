"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, MailCheck, Mail } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button, ButtonLink, Field, Input } from "@/components/ui";
import { forgotSchema, type ForgotValues } from "@/lib/validation";
import { useAuthStore } from "@/store/auth";
import { toast } from "@/store/ui";
// import { sleep } from "@/utils/helpers"; // no pretend delays now: the server answers
import { AuthLayout } from "./AuthLayout";

export function ForgotPasswordForm() {
  const requestReset = useAuthStore((s) => s.requestReset);
  const [sent, setSent] = useState<{ email: string; token: string } | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ForgotValues>({ resolver: zodResolver(forgotSchema), defaultValues: { email: "" } });

  const onSubmit = async ({ email }: ForgotValues) => {
    // await sleep(800); // was a pretend delay; the server answers now
    const res = await requestReset(email);
    if (!res.ok || !res.token) {
      setError("email", { message: res.error });
      return;
    }
    setSent({ email, token: res.token });
    toast.success("Reset link sent (demo)", "In this demo the link is shown on screen.");
  };

  return (
    <AuthLayout>
      <Link href="/login" className="mb-8 inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-accent">
        <ArrowLeft className="h-4 w-4" /> Back to sign in
      </Link>

      {sent ? (
        <div>
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent/10 text-accent">
            <MailCheck className="h-6 w-6" />
          </span>
          <h1 className="mt-5 text-3xl font-semibold tracking-tight text-fg">Check your inbox</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            We&apos;ve sent password reset instructions to <span className="text-fg">{sent.email}</span>.
          </p>
          <div className="mt-6 rounded-2xl border border-dashed border-accent/30 bg-accent/5 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-accent">Demo mode</p>
            <p className="mt-1.5 text-sm text-muted">
              No email is sent. Your one-time reset code is{" "}
              <span className="rounded-md bg-card-2 px-2 py-0.5 font-mono text-fg">{sent.token}</span> (valid for 15 minutes).
            </p>
          </div>
          <ButtonLink href={`/reset-password?token=${sent.token}`} size="lg" className="mt-6 w-full">
            Continue to reset password
          </ButtonLink>
        </div>
      ) : (
        <>
          <h1 className="text-3xl font-semibold tracking-tight text-fg">Forgot password?</h1>
          <p className="mt-2 text-sm text-muted">Enter your admin email and we&apos;ll send you a reset link.</p>
          <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-5" noValidate>
            <Field label="Email address" htmlFor="email" error={errors.email?.message} required>
              <Input id="email" type="email" placeholder="admin@tiptoe.com" leftIcon={<Mail />} error={!!errors.email} {...register("email")} />
            </Field>
            <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
              Send reset link
            </Button>
          </form>
        </>
      )}
    </AuthLayout>
  );
}
