"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Copy, Eye, EyeOff, Lock, Mail, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Button, Checkbox, Field, Input } from "@/components/ui";
import { loginSchema, type LoginValues } from "@/lib/validation";
import { logActivity } from "@/store/actions";
import { DEMO_EMAIL, DEMO_PASSWORD, useAuthStore } from "@/store/auth";
import { toast } from "@/store/ui";
// import { sleep } from "@/utils/helpers"; // no pretend delays now: the server answers
import { AuthLayout } from "./AuthLayout";

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const login = useAuthStore((s) => s.login);
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "", remember: true },
  });

  const onSubmit = async (values: LoginValues) => {
    setError(null);
    // await sleep(700); // was a pretend delay; the server answers now
    const res = await login(values.email, values.password, values.remember);
    if (!res.ok) {
      setError(res.error);
      toast.error("Sign in failed", res.error);
      return;
    }
    logActivity("auth", "Admin signed in");
    toast.success("Welcome back!", "You are signed in to TIPTOE Admin.");
    const next = params.get("next");
    router.replace(next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard");
  };

  const fillDemo = () => {
    setValue("email", DEMO_EMAIL, { shouldValidate: true });
    setValue("password", DEMO_PASSWORD, { shouldValidate: true });
    setError(null);
  };

  const remember = useWatch({ control, name: "remember" });

  return (
    <AuthLayout>
      <div className="mb-8">
        <p className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-accent/10 px-2.5 py-1 text-[11px] font-medium text-accent">
          <ShieldCheck className="h-3.5 w-3.5" /> Admin access
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-fg">Welcome back</h1>
        <p className="mt-2 text-sm text-muted">Sign in to manage your TIPTOE store.</p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        <Field label="Email address" htmlFor="email" error={errors.email?.message} required>
          <Input id="email" type="email" autoComplete="email" placeholder="admin@tiptoe.com" leftIcon={<Mail />} error={!!errors.email} {...register("email")} />
        </Field>

        <Field
          label="Password"
          htmlFor="password"
          error={errors.password?.message}
          required
          action={
            <Link href="/forgot-password" className="text-xs font-medium text-accent hover:underline">
              Forgot password?
            </Link>
          }
        >
          <Input
            id="password"
            type={show ? "text" : "password"}
            autoComplete="current-password"
            placeholder="••••••••"
            leftIcon={<Lock />}
            error={!!errors.password}
            rightSlot={
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                className="rounded-md p-1.5 text-subtle transition-colors hover:text-fg"
                aria-label={show ? "Hide password" : "Show password"}
              >
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            }
            {...register("password")}
          />
        </Field>

        <Checkbox label="Remember me on this device" checked={remember} onChange={(e) => setValue("remember", e.target.checked)} />

        {error && <p className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2.5 text-xs text-danger">{error}</p>}

        <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
          {isSubmitting ? "Signing in…" : "Sign in"}
        </Button>
      </form>

      <div className="mt-8 rounded-2xl border border-line bg-card p-4">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wider text-subtle">Demo credentials</p>
          <button type="button" onClick={fillDemo} className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline">
            <Copy className="h-3 w-3" /> Autofill
          </button>
        </div>
        <dl className="mt-3 space-y-1.5 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Email</dt>
            <dd className="font-mono text-fg">{DEMO_EMAIL}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Password</dt>
            <dd className="font-mono text-fg">{DEMO_PASSWORD}</dd>
          </div>
        </dl>
        <p className="mt-3 text-[11px] leading-relaxed text-subtle">
          Demo authentication only, stored in your browser. Not secure for production use.
        </p>
      </div>
    </AuthLayout>
  );
}
