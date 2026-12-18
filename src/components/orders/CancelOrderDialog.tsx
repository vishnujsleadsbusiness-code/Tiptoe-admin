"use client";

import { AlertTriangle } from "lucide-react";
import { useState } from "react";
import { Button, Field, Modal, Select, Textarea } from "@/components/ui";
import { updateOrderStatus } from "@/store/actions";
import { toast } from "@/store/ui";
import type { Order } from "@/types";

const REASONS = [
  "Customer requested cancellation",
  "Payment not received",
  "Item out of stock",
  "Suspected fraudulent order",
  "Address not serviceable",
  "Other",
];

interface Props {
  order: Order | null;
  open: boolean;
  onClose: () => void;
}

export function CancelOrderDialog({ order, open, onClose }: Props) {
  return (
    <Modal open={open} onClose={onClose} size="sm" hideClose>
      {order && <CancelForm key={order.id} order={order} onDone={onClose} />}
    </Modal>
  );
}

function CancelForm({ order, onDone }: { order: Order; onDone: () => void }) {
  const [reason, setReason] = useState(REASONS[0]);
  const [details, setDetails] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (reason === "Other" && details.trim().length < 5) {
      setError("Please describe the reason (min 5 characters)");
      return;
    }
    setBusy(true);
    // await new Promise((r) => setTimeout(r, 500)); // was a pretend delay; the server answers now
    const note = reason === "Other" ? details.trim() : details.trim() ? `${reason}: ${details.trim()}` : reason;
    const ok = await updateOrderStatus(order.id, "Cancelled", note);
    setBusy(false);
    if (ok) {
      toast.success("Order cancelled", `${order.number} was cancelled and items restocked.`);
      onDone();
    } else {
      toast.error("Could not cancel order");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-4">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-danger/10 text-danger">
          <AlertTriangle className="h-5 w-5" />
        </span>
        <div>
          <h3 className="text-base font-semibold text-fg">Cancel order {order.number}?</h3>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            Items will be returned to stock and any captured payment marked as refunded. This is a demo, so no real refund is issued.
          </p>
        </div>
      </div>
      <Field label="Reason" htmlFor="cancel-reason" required>
        <Select id="cancel-reason" value={reason} onChange={(e) => setReason(e.target.value)} options={REASONS.map((r) => ({ label: r, value: r }))} />
      </Field>
      <Field label={reason === "Other" ? "Details" : "Additional details (optional)"} htmlFor="cancel-details" error={error ?? undefined} required={reason === "Other"}>
        <Textarea
          id="cancel-details"
          rows={3}
          maxLength={200}
          value={details}
          error={!!error}
          onChange={(e) => {
            setDetails(e.target.value);
            setError(null);
          }}
        />
      </Field>
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="ghost" onClick={onDone} disabled={busy}>
          Keep order
        </Button>
        <Button variant="danger" className="bg-danger text-white hover:bg-danger/90" onClick={submit} loading={busy}>
          Cancel order
        </Button>
      </div>
    </div>
  );
}
