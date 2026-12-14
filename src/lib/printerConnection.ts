import { create } from "zustand";

/*
 * Talks to a barcode label printer straight from the browser (Chrome / Edge, on https or localhost).
 *  - Web Serial: printers that show up as a COM port, which covers USB-serial and Bluetooth printers.
 *  - WebUSB: raw USB printers. On Windows the printer driver usually holds the device; in that case
 *    use the system print dialog with the installed driver, or switch the device to WinUSB.
 * There is no backend, so network (port 9100) printers are reached through their Windows driver.
 */

export type ConnectionKind = "usb" | "serial";

interface Link {
  kind: ConnectionKind;
  name: string;
  write: (data: Uint8Array) => Promise<void>;
  close: () => Promise<void>;
}

interface PrinterConnectionState {
  status: "disconnected" | "connecting" | "connected";
  kind?: ConnectionKind;
  name?: string;
  error?: string;
}

export const usePrinterConnection = create<PrinterConnectionState>(() => ({ status: "disconnected" }));

let link: Link | null = null;

/* Minimal typings: Web Serial and WebUSB aren't in TypeScript's DOM lib. */
interface SerialPortLike {
  open(o: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
  writable: WritableStream<Uint8Array> | null;
  getInfo(): { usbVendorId?: number; usbProductId?: number };
}
interface UsbEndpoint {
  endpointNumber: number;
  direction: "in" | "out";
  type: "bulk" | "interrupt" | "isochronous";
}
interface UsbInterface {
  interfaceNumber: number;
  alternates: { interfaceClass: number; endpoints: UsbEndpoint[] }[];
}
interface UsbDeviceLike {
  productName?: string;
  manufacturerName?: string;
  configuration: { interfaces: UsbInterface[] } | null;
  open(): Promise<void>;
  close(): Promise<void>;
  selectConfiguration(n: number): Promise<void>;
  claimInterface(n: number): Promise<void>;
  transferOut(ep: number, data: BufferSource): Promise<unknown>;
}
type Nav = Navigator & {
  serial?: { requestPort(): Promise<SerialPortLike> };
  usb?: { requestDevice(o: { filters: object[] }): Promise<UsbDeviceLike>; addEventListener(t: string, f: (e: Event & { device?: UsbDeviceLike }) => void): void };
};

const nav = () => (typeof navigator === "undefined" ? undefined : (navigator as Nav));
export const supportsSerial = () => !!nav()?.serial;
export const supportsUsb = () => !!nav()?.usb;

const cancelled = (e: unknown) => e instanceof DOMException && e.name === "NotFoundError";

async function replace(next: Promise<Link>, kind: ConnectionKind) {
  usePrinterConnection.setState({ status: "connecting", error: undefined, kind });
  try {
    const l = await next;
    await disconnectPrinter(true);
    link = l;
    usePrinterConnection.setState({ status: "connected", kind: l.kind, name: l.name, error: undefined });
    return true;
  } catch (e) {
    const prev = link;
    usePrinterConnection.setState(
      prev ? { status: "connected", kind: prev.kind, name: prev.name, error: cancelled(e) ? undefined : explain(e, kind) } : { status: "disconnected", kind: undefined, name: undefined, error: cancelled(e) ? undefined : explain(e, kind) },
    );
    return false;
  }
}

function explain(e: unknown, kind: ConnectionKind) {
  const msg = e instanceof Error ? e.message : String(e);
  if (kind === "usb" && /claim|access|denied|security/i.test(msg))
    return "Windows has this printer reserved for its driver. Use “Print dialog” with the installed driver, connect it as a COM / Bluetooth port, or switch its USB driver to WinUSB.";
  if (kind === "serial" && /already open|in use|failed to open/i.test(msg)) return "That port is busy. Close other printing software (or the printer's utility) and try again.";
  return msg || "Could not connect to the printer.";
}

export function connectSerial(baudRate = 9600) {
  const serial = nav()?.serial;
  if (!serial) return Promise.resolve(false);
  return replace(
    (async () => {
      const port = await serial.requestPort();
      await port.open({ baudRate });
      const info = port.getInfo();
      const name = info.usbVendorId ? `USB serial printer (${info.usbVendorId.toString(16).padStart(4, "0")}:${(info.usbProductId ?? 0).toString(16).padStart(4, "0")})` : "Bluetooth / COM port printer";
      return {
        kind: "serial" as const,
        name,
        write: async (data: Uint8Array) => {
          if (!port.writable) throw new Error("The printer port is closed.");
          const w = port.writable.getWriter();
          try {
            await w.write(data);
          } finally {
            w.releaseLock();
          }
        },
        close: () => port.close(),
      };
    })(),
    "serial",
  );
}

export function connectUsb() {
  const usb = nav()?.usb;
  if (!usb) return Promise.resolve(false);
  return replace(
    (async () => {
      const device = await usb.requestDevice({ filters: [] });
      await device.open();
      if (!device.configuration) await device.selectConfiguration(1);
      const ifaces = device.configuration?.interfaces ?? [];
      // Prefer the USB printer class (7); fall back to any interface with a bulk OUT endpoint.
      const pick = (want?: number) =>
        ifaces
          .map((i) => ({ i, alt: i.alternates[0], ep: i.alternates[0]?.endpoints.find((e) => e.direction === "out" && e.type === "bulk") }))
          .find((x) => x.ep && (want === undefined || x.alt.interfaceClass === want));
      const found = pick(7) ?? pick();
      if (!found?.ep) throw new Error("This USB device has no printer output. Choose the label printer.");
      await device.claimInterface(found.i.interfaceNumber);
      const ep = found.ep.endpointNumber;
      const name = [device.manufacturerName, device.productName].filter(Boolean).join(" ") || "USB label printer";
      usb.addEventListener("disconnect", (ev) => {
        if (ev.device === device && link?.name === name) {
          link = null;
          usePrinterConnection.setState({ status: "disconnected", kind: undefined, name: undefined, error: "The printer was unplugged." });
        }
      });
      return {
        kind: "usb" as const,
        name,
        write: async (data: Uint8Array) => {
          for (let i = 0; i < data.length; i += 16384) await device.transferOut(ep, data.slice(i, i + 16384));
        },
        close: () => device.close(),
      };
    })(),
    "usb",
  );
}

export async function disconnectPrinter(silent = false) {
  const l = link;
  link = null;
  if (l) await l.close().catch(() => {});
  if (!silent) usePrinterConnection.setState({ status: "disconnected", kind: undefined, name: undefined, error: undefined });
}

/** Sends raw printer commands. Returns an error message, or null on success. */
export async function sendToPrinter(commands: string): Promise<string | null> {
  if (!link) return "Connect a label printer first.";
  try {
    await link.write(new TextEncoder().encode(commands));
    return null;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return `The printer didn't accept the job: ${msg}`;
  }
}
