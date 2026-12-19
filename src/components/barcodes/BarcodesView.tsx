"use client";

import {
  Bluetooth,
  Download,
  Eye,
  FileText,
  Info,
  Minus,
  Package,
  Plug,
  Plus,
  Printer,
  ScanBarcode,
  Search,
  Settings2,
  Unplug,
  Usb,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Badge, Button, Card, CardBody, CardHeader, Checkbox, EmptyState, Field, Img, Input, PageHeader, Select, Switch } from "@/components/ui";
import { useCurrency } from "@/hooks/useCurrency";
import { variantCode } from "@/lib/barcode";
import { barGeometry, buildCommands, LABEL_TEMPLATES, type LabelFields, type LabelItem, TEST_LABEL, templateById } from "@/lib/labelPrinter";
import { connectSerial, connectUsb, disconnectPrinter, sendToPrinter, supportsSerial, supportsUsb, usePrinterConnection } from "@/lib/printerConnection";
import { logActivity } from "@/store/actions";
import { useBrandStore, useCategoryStore, useProductStore } from "@/store/entities";
import { useLabelSettings } from "@/store/labels";
import { toast } from "@/store/ui";
import type { Product } from "@/types";
import { cn } from "@/utils/cn";
import { LabelPrintPortal, LabelView } from "./LabelView";

type Rule = "one" | "stock";
/** productId -> size (or "_" for the product barcode) -> number of labels */
type Quantities = Record<string, Record<string, number>>;

const PREVIEW_LIMIT = 60;
const PRINT_LIMIT = 3000;
const SKU_KEY = "_";

function defaultQty(p: Product, content: "variant" | "sku", rule: Rule): Record<string, number> {
  if (content === "sku" || p.sizes.length === 0) return { [SKU_KEY]: rule === "stock" ? Math.min(Math.max(p.stock, 1), 999) : 1 };
  return Object.fromEntries(p.sizes.map((s) => [s, rule === "stock" ? Math.min(p.sizeStock[s] ?? 0, 999) : 1]));
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "application/octet-stream" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function BarcodesView() {
  const params = useSearchParams();
  const fmt = useCurrency();
  const money = (n: number) => fmt(n);
  const products = useProductStore((s) => s.items);
  const categories = useCategoryStore((s) => s.items);
  const brands = useBrandStore((s) => s.items);
  const settings = useLabelSettings();
  const conn = usePrinterConnection();
  const tpl = templateById(settings.templateId);
  const direct = settings.mode === "direct" && !tpl.sheet;

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [rule, setRule] = useState<Rule>("one");
  const [skip, setSkip] = useState(0);
  const [printJob, setPrintJob] = useState<LabelItem[] | null>(null);
  const [sending, setSending] = useState(false);
  const [qty, setQty] = useState<Quantities>(() => {
    const id = params.get("product");
    const p = id ? products.find((x) => x.id === id) : undefined;
    return p ? { [p.id]: defaultQty(p, settings.content, "one") } : {};
  });

  const brandName = useMemo(() => new Map(brands.map((b) => [b.id, b.name])), [brands]);
  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter(
      (p) =>
        (!category || p.categoryId === category) &&
        (!inStockOnly || p.stock > 0) &&
        (!q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || (brandName.get(p.brandId) ?? "").toLowerCase().includes(q)),
    );
  }, [products, search, category, inStockOnly, brandName]);

  /** The print queue: one entry per distinct barcode, with its number of copies. */
  const items = useMemo<LabelItem[]>(
    () =>
      Object.entries(qty).flatMap(([id, q]) => {
        const p = productMap.get(id);
        if (!p) return [];
        const base = { name: p.name, brand: brandName.get(p.brandId), price: p.discountPrice ?? p.price, mrp: p.discountPrice ? p.price : undefined };
        if (settings.content === "sku" || p.sizes.length === 0) return (q[SKU_KEY] ?? 0) > 0 ? [{ ...base, key: p.id, code: p.sku, copies: q[SKU_KEY] }] : [];
        return p.sizes.filter((s) => (q[s] ?? 0) > 0).map((s) => ({ ...base, key: `${p.id}-${s}`, code: variantCode(p.sku, s), size: s, copies: q[s] }));
      }),
    [qty, productMap, brandName, settings.content],
  );
  const total = items.reduce((a, i) => a + i.copies, 0);
  const expanded = (list: LabelItem[], limit = Infinity) => {
    const out: LabelItem[] = [];
    for (const i of list) for (let c = 0; c < i.copies && out.length < limit; c++) out.push(i);
    return out;
  };
  const preview = useMemo(() => expanded(items, PREVIEW_LIMIT), [items]);
  const perSheet = tpl.sheet ? tpl.sheet.cols * tpl.sheet.rows : 0;
  const sheets = perSheet ? Math.ceil((total + skip) / perSheet) : 0;
  const quality = tpl.sheet ? [] : items.map((i) => barGeometry(i.code, tpl, settings.tuning.dpi).quality);
  const tooWide = quality.filter((q) => q === "too-wide").length;
  const thin = quality.filter((q) => q === "thin").length;

  const toggle = (p: Product, on: boolean) =>
    setQty((cur) => {
      const next = { ...cur };
      if (on) next[p.id] = defaultQty(p, settings.content, rule);
      else delete next[p.id];
      return next;
    });
  const setOne = (id: string, key: string, n: number) => setQty((cur) => ({ ...cur, [id]: { ...cur[id], [key]: Math.max(0, Math.min(999, n)) } }));
  const selectShown = () => setQty((cur) => ({ ...cur, ...Object.fromEntries(shown.filter((p) => !cur[p.id]).map((p) => [p.id, defaultQty(p, settings.content, rule)])) }));
  const setContent = (content: "variant" | "sku") => {
    settings.set({ content });
    setQty((cur) => Object.fromEntries(Object.keys(cur).flatMap((id) => (productMap.get(id) ? [[id, defaultQty(productMap.get(id)!, content, rule)]] : []))));
  };

  const printViaDialog = (list: LabelItem[]) => {
    setPrintJob(expanded(list));
    // let the print-only labels mount before the dialog opens
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        window.print();
        setPrintJob(null);
      }),
    );
  };

  const sendDirect = async (list: LabelItem[], what: string) => {
    if (conn.status !== "connected") {
      toast.warning("Printer not connected", "Connect your label printer, or switch to the print dialog.");
      return false;
    }
    setSending(true);
    const err = await sendToPrinter(buildCommands(list, tpl, settings.fields, settings.tuning));
    setSending(false);
    if (err) toast.error("Print failed", err);
    else toast.success(`Sent ${what} to the printer`, conn.name);
    return !err;
  };

  const print = async () => {
    if (!total) return toast.warning("Nothing to print", "Tick at least one product and give it a label count.");
    if (total > PRINT_LIMIT) return toast.warning("Too many labels", `Print up to ${PRINT_LIMIT} labels at a time.`);
    const ok = direct ? await sendDirect(items, `${total} label${total === 1 ? "" : "s"}`) : (printViaDialog(items), true);
    if (ok) logActivity("product", `Printed ${total} barcode label${total === 1 ? "" : "s"} (${tpl.name})`);
  };

  const testPrint = () => (direct ? sendDirect([TEST_LABEL], "a test label") : printViaDialog([TEST_LABEL]));

  return (
    <div>
      <PageHeader
        title="Barcodes & Labels"
        description="Generate product barcodes and print them on a barcode label printer or A4 sticker sheets."
        actions={
          <>
            <PrinterBadge direct={direct} />
            <Button icon={<Printer className="h-4 w-4" />} onClick={print} loading={sending} disabled={!total}>
              Print {total || ""} label{total === 1 ? "" : "s"}
            </Button>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="min-w-0 space-y-6">
          {/* 1. Products */}
          <Card>
            <CardHeader
              icon={<Package />}
              title="1. Products"
              description={settings.content === "variant" ? "Tick products, then set the number of labels for each size." : "Tick products, then set the number of labels for each."}
              action={<Badge tone={items.length ? "accent" : "neutral"}>{Object.keys(qty).length} selected</Badge>}
            />
            <CardBody className="space-y-3 pb-0">
              <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_180px]">
                <Input leftIcon={<Search className="h-4 w-4" />} placeholder="Search name, SKU or brand…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search products" />
                <Select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)} placeholder="All categories" options={categories.map((c) => ({ label: c.name, value: c.id }))} />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <Switch size="sm" checked={inStockOnly} onChange={setInStockOnly} label="In stock only" />
                  <label className="flex items-center gap-2 text-xs text-muted">
                    When ticked
                    <select value={rule} onChange={(e) => setRule(e.target.value as Rule)} className="h-8 cursor-pointer rounded-lg border border-line bg-card px-2 text-xs text-fg [&>option]:bg-card">
                      <option value="one">{settings.content === "variant" ? "1 label per size" : "1 label"}</option>
                      <option value="stock">1 label per pair in stock</option>
                    </select>
                  </label>
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="sm" onClick={selectShown} disabled={!shown.length}>
                    Select all shown
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setQty({})} disabled={!Object.keys(qty).length}>
                    Clear
                  </Button>
                </div>
              </div>
            </CardBody>
            <div className="mt-3 max-h-[560px] divide-y divide-line overflow-y-auto border-t border-line">
              {shown.length === 0 && <p className="px-5 py-10 text-center text-sm text-muted">No products match.</p>}
              {shown.map((p) => {
                const q = qty[p.id];
                const count = q ? Object.values(q).reduce((a, n) => a + n, 0) : 0;
                return (
                  <div key={p.id} className={cn("transition-colors", q && "bg-accent/[0.04]")}>
                    <label className="flex cursor-pointer items-center gap-3 px-4 py-3 sm:px-5">
                      <Checkbox checked={!!q} onChange={(e) => toggle(p, e.target.checked)} aria-label={`Select ${p.name}`} />
                      <Img src={p.thumbnail} alt="" className="h-10 w-10 shrink-0 rounded-lg border border-line" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-fg">{p.name}</p>
                        <p className="truncate text-xs text-subtle">
                          <span className="font-mono">{p.sku}</span> · {brandName.get(p.brandId) ?? "—"}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-sm font-semibold tabular-nums text-fg">{fmt(p.discountPrice ?? p.price)}</p>
                        <p className={cn("text-[11px]", p.stock > 0 ? "text-subtle" : "text-danger")}>{p.stock > 0 ? `${p.stock} in stock` : "Out of stock"}</p>
                      </div>
                    </label>
                    {q && (
                      <div className="flex flex-wrap items-center gap-2 px-4 pb-3 sm:pl-[4.6rem] sm:pr-5">
                        {settings.content === "sku" || p.sizes.length === 0 ? (
                          <Stepper label="Labels" sub={p.sku} value={q[SKU_KEY] ?? 0} onChange={(n) => setOne(p.id, SKU_KEY, n)} />
                        ) : (
                          p.sizes.map((s) => <Stepper key={s} label={`Size ${s}`} sub={`${p.sizeStock[s] ?? 0} in stock`} value={q[s] ?? 0} onChange={(n) => setOne(p.id, s, n)} />)
                        )}
                        <span className="ml-auto text-xs text-muted">
                          {count} label{count === 1 ? "" : "s"}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Preview */}
          <Card>
            <CardHeader
              icon={<Eye />}
              title="Preview"
              description={
                total
                  ? `${total} label${total === 1 ? "" : "s"} · ${tpl.name}${sheets ? ` · ${sheets} sheet${sheets === 1 ? "" : "s"}` : ""} · shown at real size`
                  : "Your labels appear here at real size."
              }
            />
            <CardBody>
              {total ? (
                <>
                  <div className="max-h-[520px] overflow-auto rounded-xl border border-line bg-zinc-200/70 p-4 dark:bg-zinc-800/60">
                    <div className="flex flex-wrap gap-3">
                      {preview.map((l, i) => (
                        <div key={`${l.key}-${i}`} className="shadow-sm ring-1 ring-black/10">
                          <LabelView item={l} tpl={tpl} fields={settings.fields} money={money} dpi={settings.tuning.dpi} />
                        </div>
                      ))}
                    </div>
                    {total > preview.length && <p className="mt-3 text-center text-xs text-zinc-600 dark:text-zinc-400">+ {total - preview.length} more labels</p>}
                  </div>
                  {(tooWide > 0 || thin > 0) && (
                    <p className={cn("mt-3 flex items-start gap-2 text-xs", tooWide ? "text-danger" : "text-warning")}>
                      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      {tooWide
                        ? `${tooWide} barcode${tooWide === 1 ? " is" : "s are"} too long for a ${tpl.w} mm label at ${settings.tuning.dpi} dpi and won’t scan. Use a wider label or the product barcode.`
                        : `${thin} barcode${thin === 1 ? " uses" : "s use"} the thinnest bars a ${settings.tuning.dpi} dpi printer can make. Most scanners read them; for basic scanners use a wider label, the product barcode, or a 300 dpi printer.`}
                    </p>
                  )}
                </>
              ) : (
                <EmptyState icon={<ScanBarcode />} title="No labels yet" description="Tick products above to generate their barcodes." />
              )}
            </CardBody>
          </Card>
        </div>

        {/* Right column: label + printer setup */}
        <div className="min-w-0 space-y-6 lg:sticky lg:top-20 lg:self-start">
          <LabelSetup skip={skip} setSkip={setSkip} setContent={setContent} />
          <PrinterSetup onTest={testPrint} onDownload={() => (total ? download(`tiptoe-labels-${tpl.id}.prn`, buildCommands(items, tpl, settings.fields, settings.tuning)) : toast.warning("Nothing to export", "Tick at least one product first."))} sending={sending} />
        </div>
      </div>

      {printJob && <LabelPrintPortal labels={printJob} tpl={tpl} fields={settings.fields} money={money} skip={tpl.sheet ? skip : 0} dpi={settings.tuning.dpi} />}
    </div>
  );
}

function Stepper({ label, sub, value, onChange }: { label: string; sub: string; value: number; onChange: (n: number) => void }) {
  return (
    <div className={cn("flex items-center gap-1 rounded-xl border px-2.5 py-1.5", value ? "border-accent/40 bg-card" : "border-line bg-bg/40")}>
      <div className="mr-1 min-w-0">
        <p className="text-xs font-semibold text-fg">{label}</p>
        <p className="text-[10px] text-subtle">{sub}</p>
      </div>
      <button type="button" onClick={() => onChange(value - 1)} disabled={!value} className="rounded p-1 text-muted hover:text-fg disabled:opacity-40" aria-label={`Fewer labels, ${label}`}>
        <Minus className="h-3.5 w-3.5" />
      </button>
      <input
        type="number"
        inputMode="numeric"
        min={0}
        max={999}
        value={value}
        onChange={(e) => onChange(Number(e.target.value) || 0)}
        aria-label={`Labels for ${label}`}
        className="w-9 bg-transparent text-center text-sm font-semibold tabular-nums text-fg outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
      />
      <button type="button" onClick={() => onChange(value + 1)} className="rounded p-1 text-muted hover:text-fg" aria-label={`More labels, ${label}`}>
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; hint?: string; disabled?: boolean }[] }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          disabled={o.disabled}
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "rounded-xl border px-3 py-2.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50",
            value === o.value ? "border-accent bg-accent/10" : "border-line bg-bg/40 hover:border-fg/20",
          )}
        >
          <span className={cn("block text-sm font-semibold", value === o.value ? "text-accent" : "text-fg")}>{o.label}</span>
          {o.hint && <span className="mt-0.5 block text-[11px] leading-snug text-subtle">{o.hint}</span>}
        </button>
      ))}
    </div>
  );
}

const FIELD_LABELS: [keyof LabelFields, string][] = [
  ["brand", "Brand"],
  ["name", "Product name"],
  ["size", "Size"],
  ["price", "Selling price"],
  ["mrp", "MRP (when discounted)"],
  ["codeText", "Code under barcode"],
];

function LabelSetup({ skip, setSkip, setContent }: { skip: number; setSkip: (n: number) => void; setContent: (c: "variant" | "sku") => void }) {
  const s = useLabelSettings();
  const tpl = templateById(s.templateId);
  const per = tpl.sheet ? tpl.sheet.cols * tpl.sheet.rows : 0;
  const group = (sheet: boolean) => LABEL_TEMPLATES.filter((t) => !!t.sheet === sheet);
  return (
    <Card>
      <CardHeader icon={<Settings2 />} title="2. Label" description="What the barcode holds and how the label looks." />
      <CardBody className="space-y-5">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">Barcode</p>
          <Segmented
            value={s.content}
            onChange={setContent}
            options={[
              { value: "variant", label: "Size barcode", hint: "SKU + size. A POS scan adds that exact size." },
              { value: "sku", label: "Product barcode", hint: "SKU only. The POS asks for the size." },
            ]}
          />
        </div>

        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">Label stock</p>
          {[false, true].map((sheet) => (
            <div key={String(sheet)} className="mb-3 last:mb-0">
              <p className="mb-1.5 text-[11px] text-subtle">{sheet ? "A4 sticker sheets · office printer" : "Rolls · barcode label printer"}</p>
              <div className="space-y-1.5">
                {group(sheet).map((t) => (
                  <label key={t.id} className={cn("flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 transition-colors", s.templateId === t.id ? "border-accent bg-accent/10" : "border-line hover:border-fg/20")}>
                    <input type="radio" name="label-template" className="accent-[var(--color-accent)]" checked={s.templateId === t.id} onChange={() => s.set({ templateId: t.id })} />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-fg">{t.name}</span>
                      <span className="block truncate text-[11px] text-subtle">{t.hint}</span>
                    </span>
                  </label>
                ))}
              </div>
            </div>
          ))}
          {tpl.sheet && (
            <Field label="Skip used stickers" hint={`Start printing at sticker ${skip + 1} of ${per} on the first sheet.`} className="mt-3">
              <Input type="number" min={0} max={per - 1} value={skip} onChange={(e) => setSkip(Math.max(0, Math.min(per - 1, Number(e.target.value) || 0)))} />
            </Field>
          )}
        </div>

        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">Print on label</p>
          <div className="space-y-2.5">
            {FIELD_LABELS.map(([k, label]) => (
              <Switch key={k} size="sm" label={label} checked={s.fields[k]} onChange={(v) => s.setFields({ [k]: v })} />
            ))}
          </div>
        </div>
      </CardBody>
    </Card>
  );
}

function PrinterBadge({ direct }: { direct: boolean }) {
  const conn = usePrinterConnection();
  if (!direct) return <Badge icon={<FileText className="h-3 w-3" />}>Print dialog</Badge>;
  if (conn.status === "connected") return <Badge tone="success" dot>{conn.name}</Badge>;
  return <Badge tone="warning" dot>{conn.status === "connecting" ? "Connecting…" : "Printer not connected"}</Badge>;
}

function PrinterSetup({ onTest, onDownload, sending }: { onTest: () => void; onDownload: () => void; sending: boolean }) {
  const s = useLabelSettings();
  const conn = usePrinterConnection();
  const tpl = templateById(s.templateId);
  const sheet = !!tpl.sheet;
  const mode = sheet ? "dialog" : s.mode;
  const usb = supportsUsb();
  const serial = supportsSerial();
  const t = s.tuning;

  return (
    <Card>
      <CardHeader icon={<Printer />} title="3. Printer" description="Print through Windows, or send straight to a barcode label printer." />
      <CardBody className="space-y-4">
        <Segmented
          value={mode}
          onChange={(m) => s.set({ mode: m })}
          options={[
            { value: "dialog", label: "Print dialog", hint: "Any installed printer, via its driver" },
            { value: "direct", label: "Label printer", hint: sheet ? "Rolls only, not A4 sheets" : "Direct USB / Bluetooth", disabled: sheet },
          ]}
        />

        {mode === "dialog" ? (
          <div className="space-y-2 rounded-xl border border-line bg-bg/40 p-3 text-xs leading-relaxed text-muted">
            {sheet ? (
              <p>Load the A4 sticker sheet in an office printer. In the print dialog set Margins to <b className="text-fg">None</b> and Scale to <b className="text-fg">100%</b>.</p>
            ) : (
              <>
                <p>Works with any barcode label printer that has its Windows driver installed (TSC, TVS, Zebra, Xprinter, Honeywell, Godex and others).</p>
                <ol className="list-decimal space-y-0.5 pl-4">
                  <li>Choose the label printer as the destination.</li>
                  <li>
                    Paper size <b className="text-fg">{tpl.w} × {tpl.h} mm</b> (set it once in the driver&apos;s Printing preferences).
                  </li>
                  <li>
                    Margins <b className="text-fg">None</b>, Scale <b className="text-fg">100%</b>, headers and footers off.
                  </li>
                </ol>
              </>
            )}
          </div>
        ) : null}
        {mode === "dialog" ? (
          !sheet && (
            <Field label="Label printer resolution" hint="Bars are sized to whole printer dots so they scan reliably.">
              <Select value={String(t.dpi)} onChange={(e) => s.setTuning({ dpi: Number(e.target.value) as 203 | 300 })} options={[{ value: "203", label: "203 dpi (most label printers)" }, { value: "300", label: "300 dpi" }]} />
            </Field>
          )
        ) : (
          <>
            <div className="rounded-xl border border-line bg-bg/40 p-3">
              <div className="flex items-center gap-2">
                <span className={cn("h-2.5 w-2.5 shrink-0 rounded-full", conn.status === "connected" ? "bg-success" : conn.status === "connecting" ? "animate-pulse bg-warning" : "bg-subtle")} />
                <p className="min-w-0 flex-1 truncate text-sm font-medium text-fg">{conn.status === "connected" ? conn.name : conn.status === "connecting" ? "Waiting for you to pick the printer…" : "No printer connected"}</p>
                {conn.status === "connected" && (
                  <Button variant="ghost" size="sm" icon={<Unplug className="h-3.5 w-3.5" />} onClick={() => disconnectPrinter()}>
                    Disconnect
                  </Button>
                )}
              </div>
              {conn.error && <p className="mt-2 text-xs leading-relaxed text-danger">{conn.error}</p>}
              {usb || serial ? (
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Button variant="secondary" size="sm" icon={<Usb className="h-3.5 w-3.5" />} disabled={!usb || conn.status === "connecting"} onClick={() => connectUsb()}>
                    USB
                  </Button>
                  <Button variant="secondary" size="sm" icon={<Bluetooth className="h-3.5 w-3.5" />} disabled={!serial || conn.status === "connecting"} onClick={() => connectSerial(s.baudRate)}>
                    COM / Bluetooth
                  </Button>
                </div>
              ) : (
                <p className="mt-2 text-xs leading-relaxed text-muted">This browser can&apos;t talk to printers directly. Use Chrome or Edge (on https or localhost), or switch to the print dialog.</p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Printer language" className="col-span-2">
                <Select
                  value={t.language}
                  onChange={(e) => s.setTuning({ language: e.target.value as "tspl" | "zpl" })}
                  options={[
                    { value: "tspl", label: "TSPL · TSC, TVS, Xprinter, most printers" },
                    { value: "zpl", label: "ZPL · Zebra" },
                  ]}
                />
              </Field>
              <Field label="Resolution">
                <Select value={String(t.dpi)} onChange={(e) => s.setTuning({ dpi: Number(e.target.value) as 203 | 300 })} options={[{ value: "203", label: "203 dpi" }, { value: "300", label: "300 dpi" }]} />
              </Field>
              <Field label="Gap (mm)" hint="0 = continuous">
                <Input type="number" min={0} max={10} step={0.5} value={t.gap} onChange={(e) => s.setTuning({ gap: Math.max(0, Math.min(10, Number(e.target.value) || 0)) })} />
              </Field>
              <Field label="Darkness">
                <Select value={String(t.density)} onChange={(e) => s.setTuning({ density: Number(e.target.value) })} options={Array.from({ length: 16 }, (_, i) => ({ value: String(i), label: String(i) }))} />
              </Field>
              <Field label="Speed">
                <Select value={String(t.speed)} onChange={(e) => s.setTuning({ speed: Number(e.target.value) })} options={[2, 3, 4, 5, 6].map((n) => ({ value: String(n), label: `${n} in/s` }))} />
              </Field>
              {serial && (
                <Field label="Baud rate (COM / Bluetooth)" className="col-span-2">
                  <Select value={String(s.baudRate)} onChange={(e) => s.set({ baudRate: Number(e.target.value) })} options={[9600, 19200, 38400, 57600, 115200].map((n) => ({ value: String(n), label: String(n) }))} />
                </Field>
              )}
            </div>
          </>
        )}

        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" size="sm" icon={<Plug className="h-3.5 w-3.5" />} onClick={onTest} loading={sending}>
            Test print
          </Button>
          <Button variant="outline" size="sm" icon={<Download className="h-3.5 w-3.5" />} onClick={onDownload} disabled={sheet} title={sheet ? "Printer files are for label rolls" : undefined}>
            Printer file (.prn)
          </Button>
        </div>
        {!sheet && (
          <p className="text-[11px] leading-relaxed text-subtle">
            The .prn file holds raw {t.language.toUpperCase()} commands. Send it from the printer&apos;s own utility, or with <span className="font-mono">copy /b file.prn \\PC\SharedPrinter</span>.
          </p>
        )}
      </CardBody>
    </Card>
  );
}
