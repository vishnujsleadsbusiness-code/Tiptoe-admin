"use client";

import { Box, Loader2, Rotate3d, TriangleAlert } from "lucide-react";
import Script from "next/script";
import { useEffect, useState } from "react";
import type { Model3D } from "@/types";
import { cn } from "@/utils/cn";
import { formatBytes } from "@/utils/helpers";

const MODEL_VIEWER_SRC = "https://ajax.googleapis.com/ajax/libs/model-viewer/4.0.0/model-viewer.min.js";

export const DEMO_MODEL: Model3D = {
  name: "Astronaut.glb (demo)",
  url: "https://modelviewer.dev/shared-assets/models/Astronaut.glb",
};

function useModelViewerReady() {
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    if (typeof customElements === "undefined") return;
    customElements.whenDefined("model-viewer").then(() => alive && setReady(true));
    // If the CDN is unreachable (offline), stop waiting after a while.
    const t = setTimeout(() => alive && !customElements.get("model-viewer") && setFailed(true), 12000);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, []);
  return { ready, failed, setFailed };
}

interface ModelPreviewProps {
  model?: Model3D | null;
  className?: string;
}

/** Interactive GLB/GLTF preview powered by Google <model-viewer> (loaded from CDN), with offline fallback. */
export function ModelPreview({ model, className }: ModelPreviewProps) {
  const { ready, failed, setFailed } = useModelViewerReady();
  const sessionOnly = model?.url.startsWith("blob:");

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-xl border border-line bg-[radial-gradient(80%_80%_at_50%_30%,rgba(198,255,0,0.08),transparent_70%),var(--color-bg)]",
        className,
      )}
    >
      <Script src={MODEL_VIEWER_SRC} type="module" strategy="afterInteractive" onError={() => setFailed(true)} />
      <div className="absolute inset-0 opacity-[0.06] [background-image:linear-gradient(var(--color-line)_1px,transparent_1px),linear-gradient(90deg,var(--color-line)_1px,transparent_1px)] [background-size:28px_28px]" />

      {model && ready ? (
        <model-viewer
          key={model.url}
          src={model.url}
          alt={model.name}
          camera-controls=""
          auto-rotate=""
          shadow-intensity="1"
          touch-action="pan-y"
          style={{ width: "100%", height: "100%", background: "transparent" }}
        />
      ) : (
        <div className="relative flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
          <div className="relative [perspective:600px]">
            <div className="flex h-16 w-16 animate-[spin_8s_linear_infinite] items-center justify-center rounded-2xl border border-accent/30 bg-accent/10 text-accent [transform-style:preserve-3d]">
              <Box className="h-7 w-7" />
            </div>
          </div>
          {model && !failed ? (
            <p className="flex items-center gap-2 text-xs text-muted">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-accent" /> Loading 3D viewer…
            </p>
          ) : model && failed ? (
            <>
              <p className="text-sm font-medium text-fg">{model.name}</p>
              <p className="max-w-xs text-xs text-subtle">
                3D viewer couldn&apos;t load (offline?). The model is attached and will render on the storefront.
              </p>
            </>
          ) : (
            <>
              <p className="text-sm font-medium text-fg">No 3D model attached</p>
              <p className="max-w-xs text-xs text-subtle">Upload a .glb / .gltf file or paste a model URL to preview it here.</p>
            </>
          )}
        </div>
      )}

      {model && (
        <div className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex max-w-full items-center gap-1.5 truncate rounded-lg bg-black/60 px-2 py-1 text-[11px] text-white backdrop-blur">
            <Rotate3d className="h-3.5 w-3.5 text-accent" />
            {model.name}
            {model.size ? ` · ${formatBytes(model.size)}` : ""}
          </span>
          {sessionOnly && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-warning/20 px-2 py-1 text-[11px] text-warning backdrop-blur">
              <TriangleAlert className="h-3 w-3" /> Session-only file
            </span>
          )}
        </div>
      )}
    </div>
  );
}
