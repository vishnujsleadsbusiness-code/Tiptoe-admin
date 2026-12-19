"use client";

// import { Download, FileText, MessageCircle, Send, Share2 } from "lucide-react";
import { Download, MessageCircle, Send } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button, Field, Input, Modal, Textarea } from "@/components/ui";
// import { canShareFiles, downloadFile, receiptPdf } from "@/lib/receiptPdf";
import { downloadFile, receiptPdf } from "@/lib/receiptPdf";
// import { toast } from "@/store/ui";
import { Receipt } from "./Receipt";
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
    ...order.items.map((it) => {
      const parts = [it.size ? `Size ${it.size}` : "", it.color].filter(Boolean);
      const variant = parts.length ? ` (${parts.join(", ")})` : "";
      return `• ${it.name}${variant} ${it.quantity} × ${fmt(it.price)} = ${fmt(it.price * it.quantity)}`;
    }),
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

/** Short note sent with the receipt PDF. */
export function receiptCaption(order: Order, storeName: string, fmt: Fmt) {
  const due = order.pos?.balance ? ` · Balance due ${fmt(order.pos.balance)}` : "";
  return `Receipt ${order.number} from ${storeName} · Total ${fmt(order.total)}${due}. Thank you for shopping with us!`;
}

/**
 * "WhatsApp" button: dialog with the customer's number and the receipt text.
 * - "Send WhatsApp" opens WhatsApp on that number with the text ready.
 * - "Download PDF" saves the receipt as a PDF.
 * (The "Share PDF" button is hidden; its code is kept commented below.)
 */
export function WhatsAppReceiptButton({ order, size = "sm", className, label = "WhatsApp" }: { order: Order; size?: "sm" | "md"; className?: string; label?: string }) {
  const fmt = useCurrency();
  const storeName = useSettingsStore((s) => s.settings.store.name);
  const customer = useCustomerStore((s) => s.items.find((c) => c.id === order.customerId));
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState("");
  const [text, setText] = useState("");
  const [touched, setTouched] = useState(false);
  const [pdf, setPdf] = useState<File | null>(null);
  const [pdfError, setPdfError] = useState(false);
  // const [shareFiles, setShareFiles] = useState(false);
  const receiptRef = useRef<HTMLDivElement>(null);

  const start = () => {
    setPhone(order.customerPhone || customer?.phone || "");
    // setText(receiptCaption(order, storeName, fmt));
    setText(receiptMessage(order, storeName, fmt));
    setTouched(false);
    setPdf(null);
    setPdfError(false);
    // setShareFiles(canShareFiles());
    setOpen(true);
  };

  // Make the PDF as soon as the dialog opens, so Share can open the share menu straight away
  // (phones only allow it right after a tap, with no waiting in between).
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      if (!receiptRef.current) return;
      try {
        const file = await receiptPdf(receiptRef.current, `Receipt-${order.number}.pdf`);
        if (!cancelled) setPdf(file);
      } catch {
        if (!cancelled) setPdfError(true);
      }
    }, 150);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [open, order.number]);

  const number = toWhatsAppNumber(phone);
  const waLink = (message: string) =>
    number ? `https://wa.me/${number}?text=${encodeURIComponent(message)}` : `https://wa.me/?text=${encodeURIComponent(message)}`;

  // Share PDF button hidden: kept for reference.
  // /** Share menu with the PDF (pick WhatsApp there), or download + open the WhatsApp chat. */
  // const sharePdf = async () => {
  //   if (!pdf) return;
  //   if (shareFiles) {
  //     try {
  //       await navigator.share({ files: [pdf], title: `Receipt ${order.number}`, text: text.trim() || undefined });
  //       setOpen(false);
  //     } catch (e) {
  //       if ((e as DOMException)?.name !== "AbortError") toast.error("Couldn't open the share menu", "Use Download PDF and attach it in WhatsApp.");
  //     }
  //     return;
  //   }
  //   setTouched(true);
  //   if (!number) return;
  //   downloadFile(pdf);
  //   window.open(waLink(text), "_blank", "noopener,noreferrer");
  //   toast.info("Receipt PDF downloaded", "In the WhatsApp chat, tap the clip (attach) and choose the PDF.");
  //   setOpen(false);
  // };

  /** Opens the customer's WhatsApp chat with the receipt message (as edited in the dialog). */
  const sendText = () => {
    setTouched(true);
    if (!number || !text.trim()) return;
    // window.open(waLink(receiptMessage(order, storeName, fmt)), "_blank", "noopener,noreferrer");
    window.open(waLink(text), "_blank", "noopener,noreferrer");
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
          <div className="flex w-full flex-wrap items-center justify-end gap-2">
            {/* <Button variant="ghost" size="sm" icon={<FileText className="h-3.5 w-3.5" />} onClick={sendText} className="mr-auto">
              Text only
            </Button> */}
            <Button variant="secondary" size="sm" icon={<Download className="h-3.5 w-3.5" />} loading={!pdf && !pdfError} disabled={!pdf} onClick={() => pdf && downloadFile(pdf)}>
              Download PDF
            </Button>
            <Button size="sm" icon={<Send className="h-4 w-4" />} onClick={sendText} className="bg-[#1FAF54] text-white hover:brightness-110">
              Send WhatsApp
            </Button>
            {/* <Button
              size="sm"
              icon={shareFiles ? <Share2 className="h-4 w-4" /> : <Send className="h-4 w-4" />}
              onClick={sharePdf}
              loading={!pdf && !pdfError}
              disabled={!pdf}
              className="bg-[#1FAF54] text-white hover:brightness-110"
            >
              {shareFiles ? "Share PDF" : "Send PDF"}
            </Button> */}
          </div>
        }
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            // sharePdf();
            sendText();
          }}
        >
          {/* <p className="rounded-xl border border-line bg-bg/40 p-3 text-xs leading-relaxed text-muted">
            {pdfError
              ? "The PDF could not be made on this device. Use Text only to send the receipt as a message."
              : shareFiles
                ? "Share PDF opens your share menu with the receipt PDF attached: choose WhatsApp, then the customer."
                : "This browser can't attach files to WhatsApp directly. Send PDF downloads the receipt and opens the customer's WhatsApp chat: attach the PDF there with the clip icon."}
          </p> */}
          {pdfError && <p className="rounded-xl border border-line bg-bg/40 p-3 text-xs leading-relaxed text-muted">The PDF could not be made on this device. Send WhatsApp still sends the receipt as a message.</p>}
          <Field
            label="WhatsApp number"
            htmlFor="wa-phone"
            required
            error={touched && !number ? "Enter a valid mobile number, e.g. 98450 12345" : undefined}
            hint={!order.customerPhone && !customer?.phone ? "No number saved for this customer. Type one to send." : "10-digit numbers get +91 added."}
          >
            <Input id="wa-phone" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98450 12345" error={touched && !number} />
          </Field>
          {/* <Field label="Message with the PDF" htmlFor="wa-text" hint="You can edit it.">
            <Textarea id="wa-text" rows={3} value={text} onChange={(e) => setText(e.target.value)} className={cn("text-sm")} />
          </Field> */}
          <Field label="Message" htmlFor="wa-text" hint="You can edit it. WhatsApp opens on this number with the text ready; press Send there.">
            <Textarea id="wa-text" rows={9} value={text} onChange={(e) => setText(e.target.value)} className={cn("font-mono text-xs")} />
          </Field>
        </form>
        {/* The receipt the PDF is made from: same layout as the printed one, kept off screen. */}
        <div aria-hidden className="pointer-events-none fixed left-[-10000px] top-0">
          <div ref={receiptRef} className="bg-white">
            <Receipt order={order} />
          </div>
        </div>
      </Modal>
    </>
  );
}

// ------------------------------------------------------------------
// Previous version (sent the receipt as a WhatsApp text message only), kept for reference.
// ------------------------------------------------------------------
// /**
//  * "WhatsApp" button: opens a small dialog with the customer's number (from the sale or their
//  * profile) and the receipt text, then opens WhatsApp with the message ready to send.
//  */
// export function WhatsAppReceiptButton({ order, size = "sm", className, label = "WhatsApp" }: { order: Order; size?: "sm" | "md"; className?: string; label?: string }) {
//   const fmt = useCurrency();
//   const storeName = useSettingsStore((s) => s.settings.store.name);
//   const customer = useCustomerStore((s) => s.items.find((c) => c.id === order.customerId));
//   const [open, setOpen] = useState(false);
//   const [phone, setPhone] = useState("");
//   const [text, setText] = useState("");
//   const [touched, setTouched] = useState(false);
// 
//   const start = () => {
//     setPhone(order.customerPhone || customer?.phone || "");
//     setText(receiptMessage(order, storeName, fmt));
//     setTouched(false);
//     setOpen(true);
//   };
//   const number = toWhatsAppNumber(phone);
//   const send = () => {
//     setTouched(true);
//     if (!number || !text.trim()) return;
//     window.open(`https://wa.me/${number}?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
//     setOpen(false);
//   };
// 
//   return (
//     <>
//       <Button size={size} variant="secondary" icon={<MessageCircle className="h-3.5 w-3.5 text-[#1FAF54]" />} onClick={start} className={className}>
//         {label}
//       </Button>
//       <Modal
//         open={open}
//         onClose={() => setOpen(false)}
//         size="sm"
//         title="Send receipt on WhatsApp"
//         description={`${order.number} · ${order.customerName}`}
//         footer={
//           <>
//             <Button variant="ghost" onClick={() => setOpen(false)}>
//               Cancel
//             </Button>
//             <Button icon={<Send className="h-4 w-4" />} onClick={send} className="bg-[#1FAF54] text-white hover:brightness-110">
//               Send on WhatsApp
//             </Button>
//           </>
//         }
//       >
//         <form
//           className="space-y-4"
//           onSubmit={(e) => {
//             e.preventDefault();
//             send();
//           }}
//         >
//           <Field
//             label="WhatsApp number"
//             htmlFor="wa-phone"
//             required
//             error={touched && !number ? "Enter a valid mobile number, e.g. 98450 12345" : undefined}
//             hint={!order.customerPhone && !customer?.phone ? "No number saved for this customer. Type one to send." : "10-digit numbers get +91 added."}
//           >
//             <Input id="wa-phone" type="tel" inputMode="tel" autoFocus value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98450 12345" error={touched && !number} />
//           </Field>
//           <Field label="Message" htmlFor="wa-text" hint="You can edit it. WhatsApp opens with this text ready; press Send there.">
//             <Textarea id="wa-text" rows={9} value={text} onChange={(e) => setText(e.target.value)} className={cn("font-mono text-xs")} />
//           </Field>
//         </form>
//       </Modal>
//     </>
//   );
// }
