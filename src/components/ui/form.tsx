"use client";

import { Check, ChevronDown } from "lucide-react";
import { useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/utils/cn";

const fieldBase =
  "w-full rounded-xl border bg-bg/60 text-sm text-fg placeholder:text-subtle transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-accent/25 disabled:cursor-not-allowed disabled:opacity-60";

const fieldBorder = (error?: boolean) =>
  error ? "border-danger/70 focus:border-danger" : "border-line hover:border-line/80 focus:border-accent/60";

/* ---------------- Field wrapper ---------------- */

interface FieldProps {
  label?: ReactNode;
  htmlFor?: string;
  error?: string;
  hint?: ReactNode;
  required?: boolean;
  className?: string;
  children: ReactNode;
  action?: ReactNode;
}

export function Field({ label, htmlFor, error, hint, required, className, children, action }: FieldProps) {
  return (
    <div className={cn("space-y-1.5", className)}>
      {(label || action) && (
        <div className="flex items-center justify-between gap-2">
          {label && (
            <label htmlFor={htmlFor} className="text-xs font-medium tracking-wide text-muted">
              {label}
              {required && <span className="ml-0.5 text-accent">*</span>}
            </label>
          )}
          {action}
        </div>
      )}
      {children}
      {error ? (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-subtle">{hint}</p>
      ) : null}
    </div>
  );
}

/* ---------------- Input ---------------- */

interface InputProps extends ComponentProps<"input"> {
  error?: boolean;
  leftIcon?: ReactNode;
  rightSlot?: ReactNode;
  prefix?: string;
}

export function Input({ error, leftIcon, rightSlot, prefix, className, ...props }: InputProps) {
  const hasLeft = Boolean(leftIcon || prefix);
  return (
    <div className="relative">
      {leftIcon && (
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-subtle [&>svg]:h-4 [&>svg]:w-4">
          {leftIcon}
        </span>
      )}
      {prefix && !leftIcon && (
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-subtle">{prefix}</span>
      )}
      <input
        aria-invalid={error || undefined}
        className={cn(fieldBase, fieldBorder(error), "h-10 px-3", hasLeft && "pl-9", rightSlot && "pr-10", className)}
        {...props}
      />
      {rightSlot && <span className="absolute right-2 top-1/2 -translate-y-1/2">{rightSlot}</span>}
    </div>
  );
}

/* ---------------- Textarea ---------------- */

interface TextareaProps extends ComponentProps<"textarea"> {
  error?: boolean;
}

export function Textarea({ error, className, rows = 4, ...props }: TextareaProps) {
  return (
    <textarea
      rows={rows}
      aria-invalid={error || undefined}
      className={cn(fieldBase, fieldBorder(error), "resize-y px-3 py-2.5 leading-relaxed", className)}
      {...props}
    />
  );
}

/* ---------------- Select ---------------- */

interface SelectProps extends ComponentProps<"select"> {
  error?: boolean;
  options?: { label: string; value: string }[];
  placeholder?: string;
}

export function Select({ error, options, placeholder, className, children, ...props }: SelectProps) {
  return (
    <div className="relative">
      <select
        aria-invalid={error || undefined}
        className={cn(fieldBase, fieldBorder(error), "h-10 cursor-pointer appearance-none pl-3 pr-9 [&>option]:bg-card", className)}
        {...props}
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options?.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
    </div>
  );
}

/* ---------------- Checkbox ---------------- */

interface CheckboxProps extends Omit<ComponentProps<"input">, "type"> {
  label?: ReactNode;
  indeterminate?: boolean;
}

export function Checkbox({ label, className, id, indeterminate, checked, ...props }: CheckboxProps) {
  const autoId = useId();
  const cid = id ?? autoId;
  return (
    <label htmlFor={cid} className={cn("inline-flex cursor-pointer select-none items-center gap-2 text-sm text-muted", className)}>
      <span className="relative inline-flex h-4.5 w-4.5 shrink-0 items-center justify-center">
        <input id={cid} type="checkbox" checked={checked} className="peer sr-only" {...props} />
        <span
          className={cn(
            "flex h-4.5 w-4.5 items-center justify-center rounded-md border border-line bg-bg/60 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-accent/40",
            (checked || indeterminate) && "border-accent bg-accent",
          )}
        >
          {indeterminate ? (
            <span className="h-0.5 w-2 rounded bg-accent-fg" />
          ) : checked ? (
            <Check className="h-3 w-3 text-accent-fg" strokeWidth={3} />
          ) : null}
        </span>
      </span>
      {label}
    </label>
  );
}

/* ---------------- Switch ---------------- */

interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
  size?: "sm" | "md";
  className?: string;
  id?: string;
}

export function Switch({ checked, onChange, label, description, disabled, size = "md", className, id }: SwitchProps) {
  const autoId = useId();
  const sid = id ?? autoId;
  const track = size === "sm" ? "h-5 w-9" : "h-6 w-11";
  const knob = size === "sm" ? "h-4 w-4" : "h-5 w-5";
  const shift = size === "sm" ? "translate-x-4" : "translate-x-5";
  const control = (
    <button
      id={sid}
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex shrink-0 cursor-pointer items-center rounded-full border transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:cursor-not-allowed disabled:opacity-50",
        track,
        checked ? "border-accent bg-accent" : "border-line bg-card-2",
      )}
    >
      <span
        className={cn(
          "inline-block translate-x-0.5 rounded-full shadow transition-transform duration-200",
          knob,
          checked ? cn(shift, "bg-accent-fg") : "bg-muted",
        )}
      />
    </button>
  );
  if (!label && !description) return control;
  return (
    <div className={cn("flex items-start justify-between gap-4", className)}>
      <label htmlFor={sid} className="cursor-pointer">
        {label && <span className="block text-sm font-medium text-fg">{label}</span>}
        {description && <span className="mt-0.5 block text-xs text-subtle">{description}</span>}
      </label>
      {control}
    </div>
  );
}

/* ---------------- Chip multi-select ---------------- */

interface ChipSelectProps {
  options: { label: string; value: string; color?: string }[];
  value: string[];
  onChange: (value: string[]) => void;
  className?: string;
}

export function ChipSelect({ options, value, onChange, className }: ChipSelectProps) {
  const toggle = (v: string) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  return (
    <div className={cn("flex flex-wrap gap-2", className)}>
      {options.map((o) => {
        const active = value.includes(o.value);
        return (
          <button
            key={o.value}
            type="button"
            onClick={() => toggle(o.value)}
            aria-pressed={active}
            className={cn(
              "inline-flex h-9 min-w-10 cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 text-xs font-medium transition-all",
              active ? "border-accent bg-accent/10 text-accent" : "border-line bg-bg/40 text-muted hover:border-line hover:text-fg",
            )}
          >
            {o.color && <span className="h-3 w-3 rounded-full border border-white/20" style={{ background: o.color }} />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
