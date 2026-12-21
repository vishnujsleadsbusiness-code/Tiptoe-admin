"use client";

import {
  ArrowLeft,
  CreditCard,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Printer,
  ReceiptText,
  RefreshCw,
  Save,
  SearchX,
  ShoppingBag,
  StickyNote,
  Store,
  Ticket,
  UserRound,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import {
  Avatar,
  Badge,
  Button,
  ButtonLink,
  Card,
  CardBody,
  CardHeader,
  ColorDot,
  EmptyState,
  Field,
  Img,
  Select,
  StatusBadge,
  Textarea,
} from "@/components/ui";
import { COLOR_OPTIONS } from "@/data/constants";
import { useCurrency } from "@/hooks/useCurrency";
import { logActivity, updateOrderStatus } from "@/store/actions";
import {
  useCustomerStore,
  useOrderStore,
  useProductStore,
} from "@/store/entities";
import { toast } from "@/store/ui";
import type { Order, OrderStatus } from "@/types";
import { formatDate, timeAgo } from "@/utils/format";
import { CancelOrderDialog } from "./CancelOrderDialog";
import { EditPosOrderModal } from "./EditPosOrderModal";
import { ReceiptModal } from "@/components/pos/Receipt";
import { WhatsAppReceiptButton } from "@/components/pos/WhatsAppReceipt";
import { InvoiceModal } from "./Invoice";
import { OrderStatusModal } from "./OrderStatusModal";
import { OrderTimeline } from "./OrderTimeline";
import { canCancel, NEXT_STATUSES, orderQuantity } from "./orderUtils";

export function OrderDetail() {
  const { id } = useParams<{ id: string }>();
  const orders = useOrderStore((s) => s.items);
  const order = useMemo(() => orders.find((o) => o.id === id), [orders, id]);
  const [statusOpen, setStatusOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [invoiceOpen, setInvoiceOpen] = useState(false);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [editPosOpen, setEditPosOpen] = useState(false);

  if (!order) {
    return (
      <Card>
        <EmptyState
          icon={<SearchX />}
          title="Order not found"
          description="This order doesn't exist or may have been removed."
          action={
            <ButtonLink
              href="/orders"
              variant="secondary"
              icon={<ArrowLeft className="h-4 w-4" />}
            >
              Back to orders
            </ButtonLink>
          }
        />
      </Card>
    );
  }

  const closed = order.status === "Cancelled" || order.status === "Returned";

  return (
    <div>
      {/* Header */}
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <Link
            href={order.channel === "pos" ? "/pos-orders" : "/orders"}
            className="mb-3 inline-flex items-center gap-1.5 text-xs text-muted transition-colors hover:text-accent"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> {order.channel === "pos" ? "POS orders" : "Online orders"}
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-mono text-2xl font-semibold tracking-tight text-fg sm:text-[1.75rem]">
              {order.number}
            </h1>
            <StatusBadge status={order.status} />
            <StatusBadge status={order.paymentStatus} />
            {order.channel === "pos" && (
              <Badge tone="info" icon={<Store className="h-3 w-3" />}>
                In-store (POS)
              </Badge>
            )}
          </div>
          <p className="mt-1 text-sm text-muted">
            Placed {formatDate(order.createdAt, true)} ·{" "}
            {timeAgo(order.createdAt)} · {orderQuantity(order)} item
            {orderQuantity(order) > 1 ? "s" : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            icon={<Printer className="h-4 w-4" />}
            onClick={() => setInvoiceOpen(true)}
          >
            Print invoice
          </Button>
          {order.channel === "pos" && !closed && (
            <Button
              variant="secondary"
              icon={<Pencil className="h-4 w-4" />}
              onClick={() => setEditPosOpen(true)}
            >
              Edit bill
            </Button>
          )}
          {order.channel === "pos" && (
            <Button
              variant="secondary"
              icon={<ReceiptText className="h-4 w-4" />}
              onClick={() => setReceiptOpen(true)}
            >
              Receipt
            </Button>
          )}
          {order.channel === "pos" && <WhatsAppReceiptButton order={order} size="md" />}
          <Button
            variant="danger"
            icon={<XCircle className="h-4 w-4" />}
            disabled={!canCancel(order.status)}
            onClick={() => setCancelOpen(true)}
          >
            Cancel order
          </Button>
          <Button
            icon={<RefreshCw className="h-4 w-4" />}
            disabled={closed}
            onClick={() => setStatusOpen(true)}
          >
            Update status
          </Button>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <OrderItemsCard order={order} />
          <div className="grid gap-6 md:grid-cols-2">
            <PaymentCard order={order} />
            <NotesCard key={order.id} order={order} />
          </div>
          <Card>
            <CardHeader
              title="Order timeline"
              description="Every status change for this order"
              icon={<RefreshCw />}
            />
            <CardBody>
              <OrderTimeline order={order} />
            </CardBody>
          </Card>
        </div>

        <div className="space-y-6">
          <CustomerCard order={order} />
          <AddressCard order={order} />
          <StatusPanel key={order.status} order={order} />
        </div>
      </div>

      <OrderStatusModal
        order={order}
        open={statusOpen}
        onClose={() => setStatusOpen(false)}
      />
      <CancelOrderDialog
        order={order}
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
      />
      <InvoiceModal
        order={order}
        open={invoiceOpen}
        onClose={() => setInvoiceOpen(false)}
      />
      <ReceiptModal
        order={order}
        open={receiptOpen}
        onClose={() => setReceiptOpen(false)}
      />
      {order.channel === "pos" && (
        <EditPosOrderModal
          order={order}
          open={editPosOpen}
          onClose={() => setEditPosOpen(false)}
        />
      )}
    </div>
  );
}

function OrderItemsCard({ order }: { order: Order }) {
  const fmt = useCurrency();
  const products = useProductStore((s) => s.items);
  return (
    <Card>
      <CardHeader
        title="Order items"
        description={`${order.items.length} product${order.items.length > 1 ? "s" : ""} in this order`}
        icon={<ShoppingBag />}
      />
      {/* Phones: one stacked row per item, so nothing scrolls sideways */}
      <ul className="mt-4 divide-y divide-line/60 border-t border-line sm:hidden">
        {order.items.map((it, i) => {
          const product = products.find((p) => p.id === it.productId);
          const hex =
            product?.colors.find((c) => c.name === it.color)?.hex ??
            COLOR_OPTIONS.find((c) => c.name === it.color)?.hex;
          return (
            <li key={`${it.productId}-${i}`} className="flex gap-3 px-5 py-3.5">
              <Img
                src={product?.thumbnail ?? it.image}
                alt={it.name}
                className="h-14 w-14 shrink-0 rounded-xl border border-line"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-3">
                  {product ? (
                    <Link
                      href={`/products/${product.id}`}
                      className="min-w-0 break-words text-sm font-medium text-fg hover:text-accent"
                    >
                      {it.name}
                    </Link>
                  ) : (
                    <p className="min-w-0 break-words text-sm font-medium text-fg">
                      {it.name}
                    </p>
                  )}
                  <span className="shrink-0 text-sm font-semibold tabular-nums text-fg">
                    {fmt(it.price * it.quantity)}
                  </span>
                </div>
                <p className="truncate font-mono text-[11px] text-subtle">
                  {it.sku}
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                  {it.size && <span>Size {it.size}</span>}
                  {it.color && (
                    <span className="flex items-center gap-1.5">
                      {hex && <ColorDot hex={hex} title={it.color} />}
                      {it.color}
                    </span>
                  )}
                  <span className="tabular-nums">
                    {it.quantity} × {fmt(it.price)}
                  </span>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="mt-4 hidden overflow-x-auto sm:block">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="border-y border-line bg-bg/40 text-[11px] uppercase tracking-wider text-subtle">
              <th className="px-5 py-2.5 text-left font-semibold">Product</th>
              <th className="px-3 py-2.5 text-left font-semibold">Variant</th>
              <th className="px-3 py-2.5 text-center font-semibold">Qty</th>
              <th className="px-3 py-2.5 text-right font-semibold">Price</th>
              <th className="px-5 py-2.5 text-right font-semibold">Total</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((it, i) => {
              const product = products.find((p) => p.id === it.productId);
              const hex =
                product?.colors.find((c) => c.name === it.color)?.hex ??
                COLOR_OPTIONS.find((c) => c.name === it.color)?.hex;
              return (
                <tr
                  key={`${it.productId}-${i}`}
                  className="border-b border-line/60 last:border-0"
                >
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <Img
                        src={product?.thumbnail ?? it.image}
                        alt={it.name}
                        className="h-12 w-12 shrink-0 rounded-xl border border-line"
                      />
                      <div className="min-w-0">
                        {product ? (
                          <Link
                            href={`/products/${product.id}`}
                            className="font-medium text-fg hover:text-accent"
                          >
                            {it.name}
                          </Link>
                        ) : (
                          <p className="font-medium text-fg">{it.name}</p>
                        )}
                        <p className="font-mono text-[11px] text-subtle">
                          {it.sku}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3.5">
                    <div className="flex flex-col gap-1 text-xs text-muted">
                      {it.size && <span>Size {it.size}</span>}
                      {it.color && (
                        <span className="flex items-center gap-1.5">
                          {hex && <ColorDot hex={hex} title={it.color} />}
                          {it.color}
                        </span>
                      )}
                      {!it.size && !it.color && <span className="text-subtle">—</span>}
                    </div>
                  </td>
                  <td className="px-3 py-3.5 text-center text-muted">
                    {it.quantity}
                  </td>
                  <td className="px-3 py-3.5 text-right tabular-nums text-muted">
                    {fmt(it.price)}
                  </td>
                  <td className="px-5 py-3.5 text-right font-semibold tabular-nums text-fg">
                    {fmt(it.price * it.quantity)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function PaymentCard({ order }: { order: Order }) {
  const fmt = useCurrency();
  const row = (label: React.ReactNode, value: React.ReactNode, cls = "") => (
    <div className={`flex items-center justify-between gap-4 text-sm ${cls}`}>
      <dt className="text-muted">{label}</dt>
      <dd className="tabular-nums text-fg">{value}</dd>
    </div>
  );
  return (
    <Card>
      <CardHeader title="Payment summary" icon={<CreditCard />} />
      <CardBody>
        <dl className="space-y-2.5">
          {row("Subtotal", fmt(order.subtotal))}
          {order.discount > 0 &&
            row(
              <span className="flex items-center gap-1.5">
                Discount
                {order.couponCode && (
                  <Badge tone="accent" icon={<Ticket className="h-3 w-3" />}>
                    {order.couponCode}
                  </Badge>
                )}
              </span>,
              <span className="text-success">- {fmt(order.discount)}</span>,
            )}
          {row(order.pos?.gstRate !== undefined ? `Tax (GST ${order.pos.gstRate}%)` : "Tax (GST)", fmt(order.tax, { decimals: 2 }))}
          {row(
            "Shipping",
            order.shipping ? (
              fmt(order.shipping)
            ) : (
              <span className="text-success">Free</span>
            ),
          )}
          <div className="my-1 border-t border-dashed border-line" />
          {row(
            <span className="font-semibold text-fg">Total</span>,
            <span className="text-lg font-semibold">{fmt(order.total)}</span>,
          )}
          <div className="mt-3 grid grid-cols-2 gap-3 rounded-xl border border-line bg-bg/40 p-3">
            <div>
              <p className="text-[10px] uppercase tracking-wider text-subtle">
                Method
              </p>
              <p className="mt-0.5 text-sm font-medium text-fg">
                {order.paymentMethod}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-subtle">
                Status
              </p>
              <div className="mt-1">
                <StatusBadge status={order.paymentStatus} />
              </div>
            </div>
          </div>
          {order.pos && (
            <div className="mt-3 grid grid-cols-2 gap-3 rounded-xl border border-line bg-bg/40 p-3 text-sm">
              <PosFact label="Cashier" value={order.pos.cashier} />
              {order.pos.tendered !== undefined && (
                <PosFact
                  label="Cash received"
                  value={fmt(order.pos.tendered)}
                />
              )}
              {order.pos.change ? (
                <PosFact label="Change given" value={fmt(order.pos.change)} />
              ) : null}
              {order.pos.paid !== undefined && (
                <PosFact label="Paid so far" value={fmt(order.pos.paid)} />
              )}
              {order.pos.balance ? (
                <PosFact
                  label="Balance pending"
                  value={fmt(order.pos.balance)}
                />
              ) : null}
              {order.pos.collections?.map((c, i) => (
                <PosFact
                  key={i}
                  label={`Collected ${formatDate(c.at)}`}
                  value={`${fmt(c.amount)} · ${c.method}`}
                />
              ))}
              {order.pos.reference && (
                <PosFact label="Reference" value={order.pos.reference} />
              )}
              {order.pos.roundOff ? (
                <PosFact
                  label="Round off"
                  value={`${order.pos.roundOff > 0 ? "+" : "−"}${fmt(Math.abs(order.pos.roundOff), { decimals: 2 })}`}
                />
              ) : null}
            </div>
          )}
        </dl>
      </CardBody>
    </Card>
  );
}

function NotesCard({ order }: { order: Order }) {
  const update = useOrderStore((s) => s.update);
  const [notes, setNotes] = useState(order.notes ?? "");
  const dirty = notes !== (order.notes ?? "");
  return (
    <Card>
      <CardHeader
        title="Internal notes"
        description="Visible to admins only"
        icon={<StickyNote />}
      />
      <CardBody className="space-y-3">
        <Textarea
          rows={5}
          maxLength={500}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Add a note about this order…"
          aria-label="Internal notes"
        />
        <div className="flex items-center justify-between">
          <span className="text-[11px] text-subtle">{notes.length}/500</span>
          <Button
            size="sm"
            variant="secondary"
            disabled={!dirty}
            icon={<Save className="h-3.5 w-3.5" />}
            onClick={() => {
              update(order.id, { notes: notes.trim() });
              logActivity("order", `Notes updated on order ${order.number}`);
              toast.success("Notes saved");
            }}
          >
            Save notes
          </Button>
        </div>
      </CardBody>
    </Card>
  );
}

function CustomerCard({ order }: { order: Order }) {
  const customers = useCustomerStore((s) => s.items);
  const orders = useOrderStore((s) => s.items);
  const fmt = useCurrency();
  const customer = customers.find((c) => c.id === order.customerId);
  const walkIn = order.customerId === "walk-in";
  const history = useMemo(
    () =>
      orders.filter(
        (o) => o.customerId === order.customerId && o.status !== "Cancelled",
      ),
    [orders, order.customerId],
  );
  const spent = history.reduce((a, o) => a + o.total, 0);

  return (
    <Card>
      <CardHeader
        title="Customer"
        icon={<UserRound />}
        action={
          customer && (
            <Link
              href={`/customers/${customer.id}`}
              className="text-xs font-medium text-accent hover:underline"
            >
              View profile
            </Link>
          )
        }
      />
      <CardBody className="space-y-4">
        <div className="flex items-center gap-3">
          <Avatar name={order.customerName} size={44} />
          <div className="min-w-0">
            <p className="truncate font-medium text-fg">{order.customerName}</p>
            <p className="text-xs text-subtle">
              {walkIn
                ? "In-store shopper · no customer record"
                : `${history.length} order${history.length !== 1 ? "s" : ""} · ${fmt(spent)} lifetime`}
            </p>
          </div>
        </div>
        {(order.customerEmail || order.customerPhone) && (
          <div className="space-y-2 text-sm">
            {order.customerEmail && (
              <a
                href={`mailto:${order.customerEmail}`}
                className="flex items-center gap-2.5 text-muted hover:text-accent"
              >
                <Mail className="h-4 w-4 shrink-0 text-subtle" />
                <span className="truncate">{order.customerEmail}</span>
              </a>
            )}
            {order.customerPhone && (
              <a
                href={`tel:${order.customerPhone.replace(/\s/g, "")}`}
                className="flex items-center gap-2.5 text-muted hover:text-accent"
              >
                <Phone className="h-4 w-4 shrink-0 text-subtle" />
                {order.customerPhone}
              </a>
            )}
          </div>
        )}
        {customer?.status === "blocked" && (
          <Badge tone="danger">Customer account is blocked</Badge>
        )}
      </CardBody>
    </Card>
  );
}

function PosFact({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] uppercase tracking-wider text-subtle">
        {label}
      </p>
      <p className="mt-0.5 truncate font-medium text-fg">{value}</p>
    </div>
  );
}

function AddressCard({ order }: { order: Order }) {
  const a = order.shippingAddress;
  if (order.channel === "pos") {
    return (
      <Card>
        <CardHeader title="Fulfilment" icon={<Store />} />
        <CardBody>
          <p className="text-sm font-medium text-fg">Sold in store</p>
          <p className="mt-1 text-sm text-muted">
            Handed over at the counter
            {order.pos?.cashier ? ` by ${order.pos.cashier}` : ""}. No shipping
            needed.
          </p>
        </CardBody>
      </Card>
    );
  }
  return (
    <Card>
      <CardHeader title="Shipping address" icon={<MapPin />} />
      <CardBody>
        <address className="text-sm not-italic leading-relaxed text-muted">
          <span className="font-medium text-fg">{order.customerName}</span>
          <br />
          {a.line1}
          {a.line2 && (
            <>
              <br />
              {a.line2}
            </>
          )}
          <br />
          {a.city}, {a.state} {a.pincode}
          <br />
          {a.country}
        </address>
      </CardBody>
    </Card>
  );
}

function StatusPanel({ order }: { order: Order }) {
  const options = NEXT_STATUSES[order.status];
  const [status, setStatus] = useState<OrderStatus | "">(options[0] ?? "");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const apply = async () => {
    if (!status) return;
    if (status === "Cancelled" && !note.trim()) {
      toast.warning(
        "Add a cancellation reason",
        "A note is required when cancelling.",
      );
      return;
    }
    setBusy(true);
    // await new Promise((r) => setTimeout(r, 400)); // was a pretend delay; the server answers now
    const ok = await updateOrderStatus(order.id, status, note);
    setBusy(false);
    if (ok) toast.success("Status updated", `${order.number} → ${status}`);
  };

  return (
    <Card>
      <CardHeader
        title="Update status"
        description="Move the order through fulfilment"
        icon={<RefreshCw />}
      />
      <CardBody className="space-y-4">
        {options.length === 0 ? (
          <p className="rounded-xl border border-line bg-bg/40 p-3 text-sm text-muted">
            This order is{" "}
            <span className="font-medium text-fg">
              {order.status.toLowerCase()}
            </span>
            . No further status changes are available.
          </p>
        ) : (
          <>
            <Field label="Next status" htmlFor="panel-status">
              <Select
                id="panel-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as OrderStatus)}
                options={options.map((s) => ({ label: s, value: s }))}
              />
            </Field>
            <Field
              label="Note"
              htmlFor="panel-note"
              hint={
                status === "Cancelled"
                  ? "Required for cancellation"
                  : "Optional, shown on the timeline"
              }
            >
              <Textarea
                id="panel-note"
                rows={2}
                maxLength={200}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </Field>
            <Button
              className="w-full"
              onClick={apply}
              loading={busy}
              disabled={!status}
            >
              Apply status
            </Button>
          </>
        )}
      </CardBody>
    </Card>
  );
}
