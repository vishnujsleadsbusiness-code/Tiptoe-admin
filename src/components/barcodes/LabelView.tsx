"use client";

import { createPortal } from "react-dom";
import { Barcode } from "@/components/ui/Barcode";
import { barGeometry, type LabelFields, type LabelItem, type LabelTemplate, labelLines } from "@/lib/labelPrinter";

/** One barcode label drawn at its real size in mm: the same markup is used for the preview and for printing. */
export function LabelView({
  item,
  tpl,
  fields,
  money,
  dpi = 203,
}: {
  item: LabelItem;
  tpl: LabelTemplate;
  fields: LabelFields;
  money: (n: number) => string;
  /** Label-printer resolution: bars are sized to whole printer dots so they print evenly. */
  dpi?: 203 | 300;
}) {
  const { top, size, mrp, price } = labelLines(item, fields, money);
  const scale = Math.max(0.8, Math.min(1.7, Math.min(tpl.h / 25, tpl.w / 48)));
  const brand = fields.brand ? item.brand : undefined;
  const name = fields.name ? item.name : undefined;
  // Rolls: bar width = whole printer dots (+ the SVG quiet zone of 10 modules each side). Sheets: fill the label.
  const g = barGeometry(item.code, tpl, dpi);
  const svgMm = ((g.modules + 20) * g.narrow) / g.dpm;
  const barWidth = !tpl.sheet && svgMm <= tpl.w - 3.2 ? `${svgMm.toFixed(3)}mm` : "100%";
  return (
    <div
      className="tt-label flex shrink-0 flex-col overflow-hidden bg-white leading-tight text-black"
      style={{ width: `${tpl.w}mm`, height: `${tpl.h}mm`, padding: "1.2mm 1.6mm", fontSize: `${(6.6 * scale).toFixed(2)}pt`, fontFamily: "Arial, Helvetica, sans-serif" }}
    >
      {brand && top.length > 0 && <p className="truncate text-[0.82em] font-semibold uppercase tracking-wide">{brand}</p>}
      {name && <p className="truncate font-bold">{name}</p>}
      {(size || mrp || price) && (
        <div className="flex items-baseline justify-between gap-1 whitespace-nowrap">
          <span>{size}</span>
          <span>
            {mrp && <span className="mr-1 text-[0.82em] line-through decoration-black/70">{mrp}</span>}
            {price && <b>{price}</b>}
          </span>
        </div>
      )}
      <div className="mx-auto mt-[0.6mm] min-h-0 flex-1" style={{ width: barWidth }}>
        <Barcode value={item.code} showText={false} stretch />
      </div>
      {fields.codeText && <p className="mt-[0.3mm] text-center font-mono text-[0.86em] leading-none tracking-wide">{item.code}</p>}
    </div>
  );
}

/** Print-only copy of the labels, laid out for the label roll or the A4 sticker sheet. */
export function LabelPrintPortal({
  labels,
  tpl,
  fields,
  money,
  skip = 0,
  dpi,
}: {
  labels: LabelItem[];
  tpl: LabelTemplate;
  fields: LabelFields;
  money: (n: number) => string;
  /** A4 sheets: stickers already used at the start of the first sheet. */
  skip?: number;
  dpi?: 203 | 300;
}) {
  const sheet = tpl.sheet;
  let body;
  if (sheet) {
    const per = sheet.cols * sheet.rows;
    const slots: (LabelItem | null)[] = [...Array.from({ length: skip }, () => null), ...labels];
    const pages = Array.from({ length: Math.ceil(slots.length / per) }, (_, i) => slots.slice(i * per, (i + 1) * per));
    body = pages.map((page, pi) => (
      <div
        key={pi}
        className="tt-page"
        style={{
          padding: `${sheet.marginTop}mm 0 0 ${sheet.marginLeft}mm`,
          display: "grid",
          gridTemplateColumns: `repeat(${sheet.cols}, ${tpl.w}mm)`,
          gridAutoRows: `${tpl.h}mm`,
          columnGap: `${sheet.gapX}mm`,
          rowGap: `${sheet.gapY}mm`,
        }}
      >
        {page.map((l, i) => (l ? <LabelView key={`${l.key}-${i}`} item={l} tpl={tpl} fields={fields} money={money} dpi={dpi} /> : <div key={`skip-${i}`} />))}
      </div>
    ));
  } else {
    body = labels.map((l, i) => (
      <div key={`${l.key}-${i}`} className="tt-page">
        <LabelView item={l} tpl={tpl} fields={fields} money={money} dpi={dpi} />
      </div>
    ));
  }

  return createPortal(
    <div className="tt-labels-print">
      <style>{`
.tt-labels-print { display: none; }
@media print {
  @page { size: ${sheet ? "A4 portrait" : `${tpl.w}mm ${tpl.h}mm`}; margin: 0; }
  html, body { background: #fff !important; margin: 0 !important; padding: 0 !important; }
  body > *:not(.tt-labels-print) { display: none !important; }
  .tt-labels-print { display: block !important; }
  .tt-labels-print .tt-page { break-after: page; page-break-after: always; overflow: hidden; }
  .tt-labels-print .tt-page:last-child { break-after: auto; page-break-after: auto; }
  .tt-labels-print * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}`}</style>
      {body}
    </div>,
    document.body,
  );
}
