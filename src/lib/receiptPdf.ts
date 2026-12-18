/**
 * Receipt as a PDF file, made in the browser from the same receipt layout that is printed.
 * The libraries load only when a PDF is made, so the POS page stays light.
 */
export async function receiptPdf(node: HTMLElement, fileName: string): Promise<File> {
  const [{ toCanvas }, { jsPDF }] = await Promise.all([import("html-to-image"), import("jspdf")]);
  const canvas = await toCanvas(node, { pixelRatio: 3, backgroundColor: "#ffffff", cacheBust: true });
  // 80 mm wide like a thermal receipt; as tall as the receipt needs.
  const widthMm = 80;
  const heightMm = Math.max(40, (widthMm * canvas.height) / canvas.width);
  const pdf = new jsPDF({ unit: "mm", format: [widthMm, heightMm], orientation: "portrait", compress: true });
  pdf.addImage(canvas, "PNG", 0, 0, widthMm, heightMm, undefined, "FAST");
  return new File([pdf.output("blob")], fileName, { type: "application/pdf" });
}

/** True where the browser can hand a file to other apps (phones, tablets, Windows/Mac Chrome & Edge, Safari). */
export function canShareFiles() {
  if (typeof navigator === "undefined" || typeof navigator.canShare !== "function") return false;
  try {
    return navigator.canShare({ files: [new File(["x"], "receipt.pdf", { type: "application/pdf" })] });
  } catch {
    return false;
  }
}

/** Saves a file through the browser's normal download. */
export function downloadFile(file: File) {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
