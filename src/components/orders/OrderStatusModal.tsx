"use client";

import { ArrowRight } from "lucide-react";
import { useState } from "react";
import { Button, Field, Modal, Select, StatusBadge, Textarea } from "@/components/ui";
import { updateOrderStatus } from "@/store/actions";
import { toast } from "@/store/ui";
import type { Order, OrderStatus } from "@/types";
import { NEXT_STATUSES } from "./orderUtils";

interface Props {
  order: Order | null;
  open: boolean;
  onClose: () => void;
}

export function OrderStatusModal({ order, open, onClose }: Props) {
  return (
    <Modal open={open} onClose={onClose} title="Update order status" description={order ? `Order ${order.number}` : undefined} size="sm">
      {order && <StatusForm key={order.id + order.status} order={order} onDone={onClose} />}
    </Modal>
  );
}

function StatusForm({ order, onDone }: { order: Order; onDone: () => void }) {
  const options = NEXT_STATUSES[order.status];
  const [status, setStatus] = useState<OrderStatus | "">(options[0] ?? "");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!options.length) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-muted">
          This order is <StatusBadge status={order.status} /> and can no longer change status.
        </p>
        <div className="flex justify-end">
          <Button variant="secondary" onClick={onDone}>
            Close
          </Button>
        </div>
      </div>
    );
  }

  const submit = async () => {
    if (saving) return;
    if (!status) {
      setError("Select a new status");
      return;
    }
    setSaving(true);
    const ok = await updateOrderStatus(order.id, status, note);
    setSaving(false);
    if (ok) {
      toast.success("Order updated", `${order.number} is now ${status}.`);
      onDone();
    } else {
      toast.error("Could not update order");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 rounded-xl border border-line bg-bg/40 p-3">
        <StatusBadge status={order.status} />
        <ArrowRight className="h-4 w-4 text-subtle" />
        {status ? <StatusBadge status={status} /> : <span className="text-xs text-subtle">Choose status</span>}
      </div>
      <Field label="New status" htmlFor="order-status" error={error ?? undefined} required>
        <Select
          id="order-status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as OrderStatus);
            setError(null);
          }}
          options={options.map((s) => ({ label: s, value: s }))}
        />
      </Field>
      <Field label="Note (optional)" htmlFor="order-note" hint="Shown on the order timeline">
        <Textarea id="order-note" rows={3} maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Shipped via BlueDart, AWB 123456" />
      </Field>
      {(status === "Cancelled" || status === "Returned") && (
        <p className="rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-xs text-warning">
          Items will be restocked to inventory and payment marked as refunded where applicable.
        </p>
      )}
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button onClick={submit}>Update status</Button>
      </div>
    </div>
  );
}
