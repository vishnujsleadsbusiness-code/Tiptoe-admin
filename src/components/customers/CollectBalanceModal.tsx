"use client";

import { Wallet } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { METHODS } from "@/components/pos/CheckoutModal";
import { Button, Field, Input, Modal } from "@/components/ui";
import { useCurrency } from "@/hooks/useCurrency";
import { customerBalances, orderBalance } from "@/lib/balances";
import { collectBalance } from "@/store/actions";
import { useOrderStore } from "@/store/entities";
import { toast } from "@/store/ui";
import type { Customer, PaymentMethod } from "@/types";
import { cn } from "@/utils/cn";
import { formatDate } from "@/utils/format";

interface CollectBalanceModalProps {
  customer: Customer | null;
  onClose: () => void;
}

/** Take a payment against a customer's pending balance (oldest sales are settled first). */
export function CollectBalanceModal({ customer, onClose }: CollectBalanceModalProps) {
  return (
    <Modal open={!!customer} onClose={onClose} size="md" title="Collect pending amount" description={customer?.name}>
      {customer && <CollectBody key={customer.id} customer={customer} onDone={onClose} />}
    </Modal>
  );
}

function CollectBody({ customer, onDone }: { customer: Customer; onDone: () => void }) {
  const fmt = useCurrency();
  const orders = useOrderStore((s) => s.items);
  const balance = useMemo(() => customerBalances(orders).get(customer.id), [orders, customer.id]);
  const [amount, setAmount] = useState(String(balance.amount));
  const [method, setMethod] = useState<PaymentMethod>("Cash");
  const [reference, setReference] = useState("");

  const value = Number(amount);
  const error = !amount.trim() || !Number.isFinite(value) || value <= 0 ? "Enter an amount above zero" : value > balance.amount + 0.001 ? `Only ${fmt(balance.amount)} is pending` : undefined;
  const after = Math.max(0, balance.amount - (Number.isFinite(value) ? value : 0));

  const [saving, setSaving] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (error || saving) return;
    setSaving(true);
    const res = await collectBalance(customer.id, value, method, reference);
    setSaving(false);
    if (!res.ok) {
      toast.error("Payment not saved", res.error);
      return;
    }
    toast.success(
      `${fmt(res.applied)} collected`,
      res.remaining > 0 ? `${customer.name} still owes ${fmt(res.remaining)}.` : `${customer.name}'s balance is cleared.`,
    );
    onDone();
  };

  if (balance.amount <= 0) {
    return <p className="py-6 text-center text-sm text-muted">Nothing is pending for {customer.name}.</p>;
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <div className="rounded-2xl border border-warning/30 bg-warning/10 p-4 text-center">
        <p className="text-xs font-medium uppercase tracking-wider text-muted">Pending amount</p>
        <p className="mt-1 text-3xl font-semibold tabular-nums tracking-tight text-warning">{fmt(balance.amount)}</p>
        <p className="mt-1 text-xs text-muted">
          {balance.orders.length} {balance.orders.length === 1 ? "sale" : "sales"} not fully paid
        </p>
      </div>

      <ul className="max-h-40 divide-y divide-line/60 overflow-y-auto rounded-xl border border-line text-sm">
        {balance.orders.map((o) => (
          <li key={o.id} className="flex items-center justify-between gap-3 px-3 py-2">
            <span className="min-w-0">
              <Link href={`/orders/${o.id}`} className="font-medium text-fg hover:text-accent">
                {o.number}
              </Link>
              <span className="ml-2 text-xs text-subtle">
                {formatDate(o.createdAt)} · bill {fmt(o.total)}
              </span>
            </span>
            <span className="shrink-0 font-semibold tabular-nums text-warning">{fmt(orderBalance(o))}</span>
          </li>
        ))}
      </ul>

      <Field label="Amount to pay" htmlFor="collect-amount" error={error} hint={!error ? (after > 0 ? `${fmt(after)} will still be pending` : "Clears the full balance") : undefined}>
        <Input
          id="collect-amount"
          autoFocus
          inputMode="decimal"
          prefix="₹"
          value={amount}
          onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))}
          onFocus={(e) => e.currentTarget.select()}
          error={!!error}
          className="h-12 text-lg font-semibold tabular-nums"
        />
      </Field>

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
              "flex flex-col items-center gap-1 rounded-xl border py-2.5 text-xs font-medium transition-colors",
              method === m ? "border-accent bg-accent/10 text-fg" : "border-line bg-bg/40 text-muted hover:border-accent/40 hover:text-fg",
            )}
          >
            <Icon className={cn("h-4.5 w-4.5", method === m && "text-accent")} />
            {label}
          </button>
        ))}
      </div>

      {method !== "Cash" && (
        <Field label="Reference" htmlFor="collect-ref" hint="Optional">
          <Input id="collect-ref" value={reference} onChange={(e) => setReference(e.target.value.slice(0, 40))} placeholder="e.g. UPI transaction ID" />
        </Field>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" size="lg" disabled={!!error} icon={<Wallet className="h-4 w-4" />}>
          Pay {Number.isFinite(value) && value > 0 ? fmt(value) : ""}
        </Button>
      </div>
    </form>
  );
}
