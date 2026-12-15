"use client";

import { MessageCircle, Send } from "lucide-react";
import { useState } from "react";
import { Button, Field, Input, Modal, Textarea } from "@/components/ui";
import { useCurrency } from "@/hooks/useCurrency";
import { useCustomerStore } from "@/store/entities";
import { useSettingsStore } from "@/store/settings";
import type { Order } from "@/types";
import { cn } from "@/utils/cn";

type Fmt = ReturnType<typeof useCurrency>;

/**
 * Number in the international form WhatsApp links need (digits only, with country code).
 * 10-digit Indian mobiles get 91 in front; a leading 0 or + is dropped. Null when too short.
 */
export function toWhatsAppNumber(phone: string) {
  let d = phone.replace(/\D/g, "");
  if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  if (d.length === 10) d = `91${d}`;
  return d.length >= 11 && d.length <= 15 ? d : null;
}

/** Plain-text receipt for a WhatsApp message (WhatsApp shows *text* in bold). */
export function receiptMessage(order: Order, storeName: string, fmt: Fmt) {
  const date = new Date(order.createdAt).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const lines = [
    `*${storeName.toUpperCase()}*`,
    `Receipt ${order.number} · ${date}`,
    "",
    ...order.items.map((it) => `• ${it.name} (Size ${it.size}, ${it.color}) ${it.quantity} × ${fmt(it.price)} = ${fmt(it.price * it.quantity)}`),
    "",
    `Subtotal: ${fmt(order.subtotal)}`,
  ];
  if (order.discount > 0) lines.push(`${order.couponCode ? `Coupon ${order.couponCode}` : "Discount"}: -${fmt(order.discount)}`);
  if (order.tax > 0) lines.push(`${order.pos?.gstRate !== undefined ? `GST ${order.pos.gstRate}%` : "GST"}: ${fmt(order.tax)}`);
  lines.push(`*Total: ${fmt(order.total)}*`);
  const paid = order.pos?.paid ?? order.total;
  lines.push(`Paid (${order.paymentMethod}): ${fmt(paid)}`);
  if (order.pos?.balance) lines.push(`*Balance due: ${fmt(order.pos.balance)}*`);
  lines.push("", `Thank you for shopping with ${storeName}!`);
  return lines.join("\n");
}

/**
 * "WhatsApp" button: opens a small dialog with the customer's number (from the sale or their
 * profile) and the receipt text, then opens WhatsApp with the message ready to send.
 */
export function WhatsAppReceiptButton({ order, size = "sm", className, label = "WhatsApp" }: { order: Order; size?: "sm" | "md"; className?: string; label?: string }) {
  const fmt = useCurrency();
  const storeName = useSettingsStore((s) => s.settings.store.name);
  const customer = useCustomerStore((s) => s.items.find((c) => c.id === order.customerId));
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState("");
  const [text, setText] = useState("");
  const [touched, setTouched] = useState(false);

  const start = () => {
    setPhone(order.customerPhone || customer?.phone || "");
    setText(receiptMessage(order, storeName, fmt));
    setTouched(false);
    setOpen(true);
  };
  const number = toWhatsAppNumber(phone);
  const send = () => {
    setTouched(true);
    if (!number || !text.trim()) return;
    window.open(`https://wa.me/${number}?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
    setOpen(false);
  };

  return (
    <>
      <Button size={size} variant="secondary" icon={<MessageCircle className="h-3.5 w-3.5 text-[#1FAF54]" />} onClick={start} className={className}>
        {label}
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        size="sm"
        title="Send receipt on WhatsApp"
        description={`${order.number} · ${order.customerName}`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button icon={<Send className="h-4 w-4" />} onClick={send} className="bg-[#1FAF54] text-white hover:brightness-110">
              Send on WhatsApp
            </Button>
          </>
        }
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <Field
            label="WhatsApp number"
            htmlFor="wa-phone"
            required
            error={touched && !number ? "Enter a valid mobile number, e.g. 98450 12345" : undefined}
            hint={!order.customerPhone && !customer?.phone ? "No number saved for this customer. Type one to send." : "10-digit numbers get +91 added."}
          >
            <Input id="wa-phone" type="tel" inputMode="tel" autoFocus value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98450 12345" error={touched && !number} />
          </Field>
          <Field label="Message" htmlFor="wa-text" hint="You can edit it. WhatsApp opens with this text ready; press Send there.">
            <Textarea id="wa-text" rows={9} value={text} onChange={(e) => setText(e.target.value)} className={cn("font-mono text-xs")} />
          </Field>
        </form>
      </Modal>
    </>
  );
}
