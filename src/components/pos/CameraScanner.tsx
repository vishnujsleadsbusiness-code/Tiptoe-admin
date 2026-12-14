"use client";

import { Camera, CameraOff, ScanLine } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button, Modal, Select, Switch } from "@/components/ui";

interface CameraScannerProps {
  open: boolean;
  onClose: () => void;
  /** Called for every new code seen. Return false to signal "unknown code" (keeps scanning). */
  onDetected: (code: string) => boolean;
}

/** Scans barcodes / QR codes with the device camera (phone, tablet or webcam). */
export function CameraScanner({ open, onClose, onDetected }: CameraScannerProps) {
  return (
    <Modal open={open} onClose={onClose} size="md" title="Scan with camera" description="Point the camera at a product barcode or QR code.">
      {open && <ScannerBody onClose={onClose} onDetected={onDetected} />}
    </Modal>
  );
}

interface ScannerControls {
  stop: () => void;
}

/** getUserMedia only exists on secure pages (https:// or localhost). */
function cameraSupported() {
  return typeof navigator !== "undefined" && !!navigator.mediaDevices && "getUserMedia" in navigator.mediaDevices;
}

function describeError(err: unknown) {
  const name = (err as { name?: string })?.name;
  if (name === "NotAllowedError" || name === "SecurityError") return "Camera permission was blocked. Allow camera access in the browser's address bar, then try again.";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "No camera was found on this device.";
  if (name === "NotReadableError") return "The camera is already in use by another app.";
  return "The camera could not be started.";
}

function ScannerBody({ onClose, onDetected }: { onClose: () => void; onDetected: (code: string) => boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const detectedRef = useRef(onDetected);
  const [status, setStatus] = useState<"starting" | "scanning" | "error">(() =>
    cameraSupported() ? "starting" : "error",
  );
  const [error, setError] = useState(() =>
    cameraSupported()
      ? ""
      : "Camera access needs a secure page (https:// or localhost). Use a USB scanner or type the SKU instead.",
  );
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [deviceId, setDeviceId] = useState("");
  const [continuous, setContinuous] = useState(true);
  const [last, setLast] = useState<{ code: string; ok: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const continuousRef = useRef(continuous);

  useEffect(() => {
    detectedRef.current = onDetected;
    continuousRef.current = continuous;
  }, [onDetected, continuous]);

  useEffect(() => {
    if (!cameraSupported()) return;
    let cancelled = false;
    let controls: ScannerControls | undefined;
    const seen = { code: "", at: 0 };

    (async () => {
      const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([import("@zxing/browser"), import("@zxing/library")]);
      const hints = new Map();
      hints.set(DecodeHintType.POSSIBLE_FORMATS, [
        BarcodeFormat.CODE_128,
        BarcodeFormat.EAN_13,
        BarcodeFormat.EAN_8,
        BarcodeFormat.UPC_A,
        BarcodeFormat.CODE_39,
        BarcodeFormat.QR_CODE,
      ]);
      hints.set(DecodeHintType.TRY_HARDER, true);
      const reader = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 100 });
      const video: MediaTrackConstraints = deviceId ? { deviceId: { exact: deviceId } } : { facingMode: { ideal: "environment" } };
      const c = await reader.decodeFromConstraints({ video, audio: false }, videoRef.current ?? undefined, (result) => {
        if (!result) return;
        const code = result.getText();
        const now = Date.now();
        if (code === seen.code && now - seen.at < 1500) return;
        seen.code = code;
        seen.at = now;
        const ok = detectedRef.current(code);
        setLast({ code, ok });
        if (ok && !continuousRef.current) onClose();
      });
      if (cancelled) {
        c.stop();
        return;
      }
      controls = c;
      setStatus("scanning");
      setError("");
      BrowserMultiFormatReader.listVideoInputDevices()
        .then((list) => !cancelled && setDevices(list))
        .catch(() => {});
    })().catch((err) => {
      if (cancelled) return;
      setStatus("error");
      setError(describeError(err));
    });

    return () => {
      cancelled = true;
      controls?.stop();
    };
  }, [deviceId, attempt, onClose]);

  return (
    <div className="space-y-4">
      <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-line bg-black">
        <video ref={videoRef} muted playsInline className="h-full w-full object-cover" />
        {status === "scanning" && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="relative h-[45%] w-[80%] rounded-2xl border-2 border-white/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]">
              <span className="absolute inset-x-3 top-1/2 h-0.5 -translate-y-1/2 animate-pulse rounded-full bg-[var(--color-accent)] shadow-[0_0_12px_var(--color-accent)]" />
            </div>
          </div>
        )}
        {status === "starting" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-sm text-white/80">
            <Camera className="h-6 w-6 animate-pulse" />
            Starting camera…
          </div>
        )}
        {status === "error" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-sm text-white/85">
            <CameraOff className="h-7 w-7 text-danger" />
            <p className="max-w-xs">{error}</p>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setStatus("starting");
                setAttempt((a) => a + 1);
              }}
            >
              Try again
            </Button>
          </div>
        )}
      </div>

      <div aria-live="polite" className="min-h-10 rounded-xl border border-line bg-bg/40 px-3 py-2 text-sm">
        {last ? (
          <span className="flex items-center gap-2">
            <ScanLine className={last.ok ? "h-4 w-4 text-success" : "h-4 w-4 text-danger"} />
            <span className="font-mono text-fg">{last.code}</span>
            <span className={last.ok ? "text-success" : "text-danger"}>{last.ok ? "added" : "no matching product"}</span>
          </span>
        ) : (
          <span className="text-muted">Waiting for a barcode…</span>
        )}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Switch checked={continuous} onChange={setContinuous} label="Keep scanning" description="Add several items in a row" size="sm" />
        {devices.length > 1 && (
          <Select
            aria-label="Camera"
            value={deviceId}
            onChange={(e) => setDeviceId(e.target.value)}
            options={devices.map((d, i) => ({ value: d.deviceId, label: d.label || `Camera ${i + 1}` }))}
            placeholder="Default camera"
            className="sm:w-56"
          />
        )}
      </div>
    </div>
  );
}
