"use client";

import { Printer } from "lucide-react";
import { createPortal } from "react-dom";
import { Button, Modal } from "@/components/ui";
// import { Barcode } from "@/components/ui/Barcode";
import { useCurrency } from "@/hooks/useCurrency";
import { useSettingsStore } from "@/store/settings";
import type { Order } from "@/types";

/** 80 mm thermal-style receipt. Always printed black on white, regardless of theme. */
export function Receipt({ order }: { order: Order }) {
  const fmt = useCurrency();
  const settings = useSettingsStore((s) => s.settings);
  const { store, tax } = settings;
  const units = order.items.reduce((a, i) => a + i.quantity, 0);
  const date = new Date(order.createdAt);

  return (
    <div className="receipt mx-auto w-[300px] bg-white px-4 py-5 font-mono text-[11px] leading-snug text-black">
      <div className="text-center">
        <p className="text-lg font-black tracking-[0.2em]">{store.name.toUpperCase()}</p>
        {store.tagline && <p className="text-[10px]">{store.tagline}</p>}
        <p className="mt-1 text-[10px]">{store.address}</p>
        <p className="text-[10px]">Ph {store.phone}</p>
        {store.gstin && <p className="text-[10px]">GSTIN {store.gstin}</p>}
        <p className="mt-2 border-y border-dashed border-black py-1 font-bold tracking-widest">TAX INVOICE</p>
      </div>

      <div className="mt-2 space-y-0.5">
        <Line l="Bill no" r={order.number} />
        <Line l="Date" r={date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })} />
        {order.pos?.cashier && <Line l="Cashier" r={order.pos.cashier} />}
        <Line l="Customer" r={order.customerName} />
        {order.customerPhone && <Line l="Phone" r={order.customerPhone} />}
      </div>

      <div className="mt-2 border-t border-dashed border-black pt-2">
        <div className="flex justify-between font-bold">
          <span>Item</span>
          <span>Amount</span>
        </div>
        {order.items.map((it, i) => {
          const variant = [it.size, it.color].filter(Boolean).join("/");
          return (
            <div key={i} className="mt-1.5">
              <p className="font-semibold">{it.name}</p>
              <div className="flex justify-between">
                <span>
                  {it.sku}
                  {variant ? ` · ${variant}` : ""}
                </span>
              </div>
              <div className="flex justify-between">
                <span>
                  {it.quantity} x {fmt(it.price)}
                </span>
                <span>{fmt(it.price * it.quantity)}</span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-2 space-y-0.5 border-t border-dashed border-black pt-2">
        <Line l={`Subtotal (${units} items)`} r={fmt(order.subtotal)} />
        {order.discount > 0 && <Line l={order.couponCode ? `Coupon ${order.couponCode}` : "Discount"} r={`-${fmt(order.discount)}`} />}
        {order.tax > 0 && <Line l={order.pos?.gstRate !== undefined ? `GST ${order.pos.gstRate}%` : tax.inclusive ? `${tax.label} incl.` : tax.label} r={fmt(order.tax)} />}
        {order.pos?.roundOff ? <Line l="Round off" r={`${order.pos.roundOff > 0 ? "+" : "-"}${fmt(Math.abs(order.pos.roundOff), { decimals: 2 })}`} /> : null}
        <div className="flex justify-between border-t border-black pt-1 text-sm font-black">
          <span>TOTAL</span>
          <span>{fmt(order.total)}</span>
        </div>
        <Line l={`Paid (${order.paymentMethod})`} r={fmt(order.pos?.tendered ?? order.total)} />
        {order.pos?.change ? <Line l="Change" r={fmt(order.pos.change)} /> : null}
        {order.pos?.collections?.length ? <Line l="Paid later" r={fmt(order.pos.collections.reduce((a, c) => a + c.amount, 0))} /> : null}
        {order.pos?.balance ? (
          <div className="flex justify-between text-sm font-black">
            <span>BALANCE DUE</span>
            <span>{fmt(order.pos.balance)}</span>
          </div>
        ) : null}
        {order.pos?.reference && <Line l="Ref" r={order.pos.reference} />}
      </div>

      <div className="mt-3 border-t border-dashed border-black pt-3 text-center">
        {/* Barcode hidden on the receipt and its PDF. */}
        {/* <Barcode value={order.number} height={36} /> */}
        <p className="mt-2">Thank you for shopping with us!</p>
        <p className="text-[10px]">Exchange within 7 days with this receipt. Unworn items only.</p>
      </div>
    </div>
  );
}

function Line({ l, r }: { l: string; r: string }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="shrink-0">{l}</span>
      <span className="truncate text-right">{r}</span>
    </div>
  );
}

const PRINT_CSS = `
.receipt-print-root { display: none; }
@media print {
  @page { size: 80mm auto; margin: 0; }
  body > *:not(.receipt-print-root) { display: none !important; }
  .receipt-print-root { display: block !important; }
  .receipt-print-root .receipt { width: 72mm !important; padding: 4mm 3mm !important; }
  body { background: #fff !important; }
}`;

/** Mounts a print-only copy of the receipt; call window.print() while it is mounted. */
export function ReceiptPrintPortal({ order }: { order: Order | null }) {
  if (!order || typeof document === "undefined") return null;
  return createPortal(
    <div className="receipt-print-root">
      <style>{PRINT_CSS}</style>
      <Receipt order={order} />
    </div>,
    document.body,
  );
}

/** Receipt preview with a print button, for reprinting a POS sale from the order page. */
export function ReceiptModal({ order, open, onClose }: { order: Order; open: boolean; onClose: () => void }) {
  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        size="sm"
        title="Receipt"
        description={`${order.number} · reprint`}
        footer={
          <>
            <Button variant="ghost" onClick={onClose}>
              Close
            </Button>
            <Button icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>
              Print receipt
            </Button>
          </>
        }
      >
        <div className="max-h-[60vh] overflow-y-auto rounded-xl border border-line bg-white">
          <Receipt order={order} />
        </div>
      </Modal>
      {open && <ReceiptPrintPortal order={order} />}
    </>
  );
}
