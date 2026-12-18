"use client";

import { RotateCcw, Save } from "lucide-react";
import type { ReactNode } from "react";
import { Button, Card } from "@/components/ui";
import { cn } from "@/utils/cn";

interface SectionCardProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
  action?: ReactNode;
}

/** Card wrapper used by every settings / content section. */
export function SectionCard({ title, description, icon, children, className, action }: SectionCardProps) {
  return (
    <Card className={cn("overflow-hidden", className)}>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
        <div className="flex items-start gap-3">
          {icon && (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent [&>svg]:h-4.5 [&>svg]:w-4.5">
              {icon}
            </span>
          )}
          <div>
            <h2 className="text-[15px] font-semibold text-fg">{title}</h2>
            {description && <p className="mt-0.5 text-xs text-muted">{description}</p>}
          </div>
        </div>
        {action}
      </div>
      <div className="p-5 sm:p-6">{children}</div>
    </Card>
  );
}

interface FormActionsProps {
  dirty: boolean;
  saving?: boolean;
  onReset: () => void;
  saveLabel?: string;
  className?: string;
}

/** Save + reset-to-saved footer for section forms. */
export function FormActions({ dirty, saving, onReset, saveLabel = "Save changes", className }: FormActionsProps) {
  return (
    <div className={cn("mt-6 flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between", className)}>
      <p className="text-xs text-subtle">
        {dirty ? (
          <span className="inline-flex items-center gap-1.5 text-warning">
            <span className="h-1.5 w-1.5 rounded-full bg-warning" /> Unsaved changes
          </span>
        ) : (
          "All changes saved" /* was "All changes saved to this browser" */
        )}
      </p>
      <div className="flex gap-2">
        <Button variant="ghost" onClick={onReset} disabled={!dirty || saving} icon={<RotateCcw className="h-4 w-4" />}>
          Reset
        </Button>
        <Button type="submit" loading={saving} disabled={!dirty} icon={<Save className="h-4 w-4" />}>
          {saveLabel}
        </Button>
      </div>
    </div>
  );
}

/** Segmented control (two to four options). */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode }[];
  className?: string;
}) {
  return (
    <div className={cn("inline-flex rounded-xl border border-line bg-bg/60 p-1", className)} role="radiogroup">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "flex-1 cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors [&>svg]:h-3.5 [&>svg]:w-3.5",
            value === o.value ? "bg-accent text-accent-fg" : "text-muted hover:text-fg",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
