"use client";

import { Printer } from "lucide-react";
import { createPortal } from "react-dom";
import { Button, Modal } from "@/components/ui";
import { useCurrency } from "@/hooks/useCurrency";
import { useSettingsStore } from "@/store/settings";
import type { Order } from "@/types";
import { formatDate } from "@/utils/format";

export function Invoice({ order }: { order: Order }) {
  const fmt = useCurrency();
  const settings = useSettingsStore((s) => s.settings);
  const { store, tax } = settings;
  const a = order.shippingAddress;

  return (
    <div className="bg-white p-8 font-sans text-[13px] leading-relaxed text-zinc-800">
      <div className="flex flex-wrap items-start justify-between gap-6 border-b border-zinc-200 pb-6">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-900 text-sm font-black text-lime-300">S</span>
            <span className="text-xl font-bold tracking-[0.18em] text-zinc-900">{store.name}</span>
          </div>
          <p className="mt-2 max-w-xs text-xs text-zinc-500">{store.address}</p>
          <p className="text-xs text-zinc-500">
            {store.email} · {store.phone}
          </p>
          {store.gstin && <p className="text-xs text-zinc-500">GSTIN: {store.gstin}</p>}
        </div>
        <div className="text-right">
          <p className="text-2xl font-semibold uppercase tracking-wider text-zinc-900">Tax Invoice</p>
          <p className="mt-1 text-xs text-zinc-500">
            Invoice #: <span className="font-medium text-zinc-800">INV-{order.number.replace("SV-", "")}</span>
          </p>
          <p className="text-xs text-zinc-500">
            Order #: <span className="font-medium text-zinc-800">{order.number}</span>
          </p>
          <p className="text-xs text-zinc-500">Date: {formatDate(order.createdAt)}</p>
        </div>
      </div>

      <div className="grid gap-6 py-6 sm:grid-cols-2">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Bill to</p>
          <p className="mt-1 font-semibold text-zinc-900">{order.customerName}</p>
          <p className="text-xs text-zinc-600">{order.customerEmail}</p>
          <p className="text-xs text-zinc-600">{order.customerPhone}</p>
        </div>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Ship to</p>
          <p className="mt-1 text-xs text-zinc-600">
            {a.line1}
            {a.line2 ? `, ${a.line2}` : ""}
            <br />
            {a.city}, {a.state} {a.pincode}
            <br />
            {a.country}
          </p>
        </div>
      </div>

      <table className="w-full border-collapse text-xs">
        <thead>
          <tr className="border-y border-zinc-200 bg-zinc-50 text-left text-[10px] uppercase tracking-wider text-zinc-500">
            <th className="px-2 py-2">#</th>
            <th className="px-2 py-2">Item</th>
            <th className="px-2 py-2">Variant</th>
            <th className="px-2 py-2 text-right">Qty</th>
            <th className="px-2 py-2 text-right">Price</th>
            <th className="px-2 py-2 text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((it, i) => (
            <tr key={`${it.productId}-${i}`} className="border-b border-zinc-100">
              <td className="px-2 py-2.5 text-zinc-400">{i + 1}</td>
              <td className="px-2 py-2.5">
                <p className="font-medium text-zinc-900">{it.name}</p>
                <p className="text-[10px] text-zinc-400">{it.sku}</p>
              </td>
              <td className="px-2 py-2.5 text-zinc-600">
                {[it.size ? `Size ${it.size}` : "", it.color].filter(Boolean).join(" · ") || "—"}
              </td>
              <td className="px-2 py-2.5 text-right">{it.quantity}</td>
              <td className="px-2 py-2.5 text-right">{fmt(it.price)}</td>
              <td className="px-2 py-2.5 text-right font-medium text-zinc-900">{fmt(it.price * it.quantity)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-6 flex justify-end">
        <dl className="w-full max-w-xs space-y-1.5 text-xs">
          <Row label="Subtotal" value={fmt(order.subtotal)} />
          {order.discount > 0 && <Row label={`Discount${order.couponCode ? ` (${order.couponCode})` : ""}`} value={`- ${fmt(order.discount)}`} />}
          <Row label={`${tax.label || "Tax"}`} value={fmt(order.tax, { decimals: 2 })} />
          <Row label="Shipping" value={order.shipping ? fmt(order.shipping) : "Free"} />
          <div className="flex justify-between border-t border-zinc-200 pt-2 text-sm font-semibold text-zinc-900">
            <dt>Total</dt>
            <dd>{fmt(order.total)}</dd>
          </div>
          <Row label="Payment" value={`${order.paymentMethod} · ${order.paymentStatus}`} />
        </dl>
      </div>

      <div className="mt-10 border-t border-zinc-200 pt-4 text-center text-[11px] text-zinc-400">
        Thank you for shopping with {store.name}. This is a computer-generated invoice (demo) and does not require a signature.
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-zinc-600">
      <dt>{label}</dt>
      <dd className="text-zinc-800">{value}</dd>
    </div>
  );
}

const PRINT_CSS = `
.invoice-print-root { display: none; }
@media print {
  @page { margin: 12mm; }
  body > *:not(.invoice-print-root) { display: none !important; }
  .invoice-print-root { display: block !important; }
  body { background: #fff !important; }
}`;

export function InvoiceModal({ order, open, onClose }: { order: Order | null; open: boolean; onClose: () => void }) {
  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        size="lg"
        title="Invoice preview"
        description={order ? `${order.number} · demo invoice` : undefined}
        footer={
          <>
            <Button variant="ghost" onClick={onClose}>
              Close
            </Button>
            <Button icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>
              Print invoice
            </Button>
          </>
        }
      >
        {order && (
          <div className="overflow-hidden rounded-xl border border-line shadow-2xl">
            <Invoice order={order} />
          </div>
        )}
      </Modal>
      {open &&
        order &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="invoice-print-root">
            <style>{PRINT_CSS}</style>
            <Invoice order={order} />
          </div>,
          document.body,
        )}
    </>
  );
}
