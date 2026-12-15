"use client";

import { Banknote, CreditCard, Smartphone, Wallet } from "lucide-react";
import { useState } from "react";
import { Button, Field, Input, Modal, Textarea } from "@/components/ui";
import { useCurrency } from "@/hooks/useCurrency";
import type { PaymentMethod } from "@/types";
import { cn } from "@/utils/cn";
import { type PosTotals, quickCashAmounts } from "./posUtils";

export interface PaymentDetails {
  method: PaymentMethod;
  tendered?: number;
  reference?: string;
  note?: string;
}

export const METHODS: { method: PaymentMethod; label: string; icon: typeof Banknote; refLabel?: string; refHint?: string }[] = [
  { method: "Cash", label: "Cash", icon: Banknote },
  { method: "UPI", label: "UPI", icon: Smartphone, refLabel: "UPI transaction ID", refHint: "From the customer's payment app (optional)" },
  { method: "Card", label: "Card", icon: CreditCard, refLabel: "Card approval code", refHint: "From the card terminal slip (optional)" },
  { method: "Wallet", label: "Wallet", icon: Wallet, refLabel: "Wallet reference", refHint: "Optional" },
];

interface CheckoutModalProps {
  open: boolean;
  totals: PosTotals;
  customerName: string;
  onClose: () => void;
  onComplete: (p: PaymentDetails) => void;
  busy?: boolean;
}

export function CheckoutModal({ open, totals, customerName, onClose, onComplete, busy }: CheckoutModalProps) {
  return (
    <Modal open={open} onClose={onClose} size="md" title="Take payment" description={`${totals.units} ${totals.units === 1 ? "item" : "items"} · ${customerName}`}>
      {open && <CheckoutBody totals={totals} onCancel={onClose} onComplete={onComplete} busy={busy} />}
    </Modal>
  );
}

function CheckoutBody({ totals, onCancel, onComplete, busy }: { totals: PosTotals; onCancel: () => void; onComplete: (p: PaymentDetails) => void; busy?: boolean }) {
  const fmt = useCurrency();
  const [method, setMethod] = useState<PaymentMethod>("Cash");
  const [tendered, setTendered] = useState(String(totals.total));
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");

  const cfg = METHODS.find((m) => m.method === method)!;
  const cash = Number(tendered);
  const cashValid = method !== "Cash" || (Number.isFinite(cash) && cash >= totals.total);
  const change = method === "Cash" && Number.isFinite(cash) ? Math.max(0, cash - totals.total) : 0;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cashValid || busy) return;
    onComplete({ method, tendered: method === "Cash" ? cash : undefined, reference: reference || undefined, note: note || undefined });
  };

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <div className="rounded-2xl border border-line bg-bg/40 p-4 text-center">
        <p className="text-xs font-medium uppercase tracking-wider text-muted">Amount due</p>
        <p className="mt-1 text-4xl font-semibold tabular-nums tracking-tight text-fg">{fmt(totals.total)}</p>
        {totals.discount > 0 && <p className="mt-1 text-xs text-success">Includes {fmt(totals.discount)} off</p>}
      </div>

      <div role="radiogroup" aria-label="Payment method" className="grid grid-cols-4 gap-2">
        {METHODS.map(({ method: m, label, icon: Icon }) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={method === m}
            onClick={() => {
              setMethod(m);
              setReference("");
            }}
            className={cn(
              "flex flex-col items-center gap-1.5 rounded-xl border py-3 text-xs font-medium transition-colors",
              method === m ? "border-accent bg-accent/10 text-fg" : "border-line bg-bg/40 text-muted hover:border-accent/40 hover:text-fg",
            )}
          >
            <Icon className={cn("h-5 w-5", method === m && "text-accent")} />
            {label}
          </button>
        ))}
      </div>

      {method === "Cash" ? (
        <div className="space-y-3">
          <Field label="Cash received" htmlFor="pos-tendered" error={!cashValid ? `At least ${fmt(totals.total)}` : undefined}>
            <Input
              id="pos-tendered"
              autoFocus
              inputMode="decimal"
              prefix="₹"
              value={tendered}
              onChange={(e) => setTendered(e.target.value.replace(/[^\d.]/g, ""))}
              onFocus={(e) => e.currentTarget.select()}
              error={!cashValid}
              className="h-12 text-lg font-semibold tabular-nums"
            />
          </Field>
          <div className="grid grid-cols-4 gap-2">
            {quickCashAmounts(totals.total).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setTendered(String(v))}
                className={cn("h-10 rounded-lg border text-sm font-medium tabular-nums transition-colors", cash === v ? "border-accent bg-accent/10 text-fg" : "border-line text-muted hover:text-fg")}
              >
                {v === totals.total ? "Exact" : fmt(v)}
              </button>
            ))}
          </div>
          <div className="flex items-center justify-between rounded-xl bg-success/10 px-4 py-3">
            <span className="text-sm font-medium text-success">Change to return</span>
            <span className="text-xl font-semibold tabular-nums text-success">{fmt(change)}</span>
          </div>
        </div>
      ) : (
        <Field label={cfg.refLabel ?? "Reference"} htmlFor="pos-ref" hint={cfg.refHint}>
          <Input id="pos-ref" autoFocus value={reference} onChange={(e) => setReference(e.target.value.slice(0, 40))} placeholder="e.g. 4521 8890 1123" />
        </Field>
      )}

      <Field label="Note" htmlFor="pos-note" hint="Optional, saved on the order">
        <Textarea id="pos-note" rows={2} value={note} onChange={(e) => setNote(e.target.value.slice(0, 300))} placeholder="e.g. Gift wrap requested" />
      </Field>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="ghost" onClick={onCancel}>
          Back to cart
        </Button>
        <Button type="submit" size="lg" loading={busy} disabled={!cashValid}>
          Complete sale · {fmt(totals.total)}
        </Button>
      </div>
    </form>
  );
}
