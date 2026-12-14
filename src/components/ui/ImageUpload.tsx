"use client";

import { CloudUpload, ImagePlus, Loader2, Star, Trash2, X } from "lucide-react";
import { useRef, useState, type DragEvent } from "react";
import { toast } from "@/store/ui";
import { cn } from "@/utils/cn";
import { fileToDataUrl } from "@/utils/helpers";
import { Img } from "./media";

interface ImageUploadProps {
  value?: string;
  onChange: (value: string) => void;
  label?: string;
  hint?: string;
  aspect?: "square" | "video" | "wide" | "portrait";
  maxSize?: number;
  error?: boolean;
  className?: string;
}

const aspects = {
  square: "aspect-square",
  video: "aspect-video",
  wide: "aspect-[8/3]",
  portrait: "aspect-[3/4]",
};

export function ImageUpload({ value, onChange, label = "Upload image", hint = "PNG, JPG or WEBP", aspect = "video", maxSize = 1000, error, className }: ImageUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);

  async function handle(file?: File | null) {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      toast.error("Image too large", "Please choose an image under 8 MB.");
      return;
    }
    setBusy(true);
    try {
      onChange(await fileToDataUrl(file, maxSize));
    } catch (e) {
      toast.error("Upload failed", e instanceof Error ? e.message : undefined);
    } finally {
      setBusy(false);
    }
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDrag(false);
    handle(e.dataTransfer.files?.[0]);
  };

  return (
    <div className={className}>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={onDrop}
        className={cn(
          "group relative overflow-hidden rounded-xl border border-dashed transition-colors",
          aspects[aspect],
          drag ? "border-accent bg-accent/5" : error ? "border-danger/60" : "border-line bg-bg/40 hover:border-accent/40",
        )}
      >
        {value ? (
          <>
            <Img src={value} alt="Uploaded preview" className="h-full w-full" />
            <div className="absolute inset-0 flex items-center justify-center gap-2 bg-black/60 opacity-0 transition-opacity group-hover:opacity-100">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="rounded-lg bg-white/10 px-3 py-1.5 text-xs font-medium text-white backdrop-blur hover:bg-white/20"
              >
                Replace
              </button>
              <button
                type="button"
                onClick={() => onChange("")}
                className="rounded-lg bg-danger/80 p-1.5 text-white hover:bg-danger"
                aria-label="Remove image"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </>
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex h-full w-full cursor-pointer flex-col items-center justify-center gap-2 p-4 text-center"
          >
            {busy ? (
              <Loader2 className="h-6 w-6 animate-spin text-accent" />
            ) : (
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-card-2 text-muted transition-colors group-hover:text-accent">
                <CloudUpload className="h-5 w-5" />
              </span>
            )}
            <span className="text-xs font-medium text-fg">{label}</span>
            <span className="text-[11px] text-subtle">Drag & drop or click · {hint}</span>
          </button>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          handle(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </div>
  );
}

interface MultiImageUploadProps {
  value: string[];
  onChange: (value: string[]) => void;
  thumbnail?: string;
  onThumbnailChange?: (src: string) => void;
  max?: number;
  error?: boolean;
}

export function MultiImageUpload({ value, onChange, thumbnail, onThumbnailChange, max = 8, error }: MultiImageUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function handleFiles(files: FileList | null) {
    if (!files?.length) return;
    const room = max - value.length;
    if (room <= 0) {
      toast.warning(`Maximum ${max} images`);
      return;
    }
    setBusy(true);
    try {
      const list = Array.from(files).slice(0, room);
      const urls = await Promise.all(list.map((f) => fileToDataUrl(f, 900)));
      const next = [...value, ...urls];
      onChange(next);
      if (!thumbnail && onThumbnailChange) onThumbnailChange(next[0]);
      toast.success(`${urls.length} image${urls.length > 1 ? "s" : ""} added`);
    } catch (e) {
      toast.error("Upload failed", e instanceof Error ? e.message : undefined);
    } finally {
      setBusy(false);
    }
  }

  const remove = (src: string) => {
    const next = value.filter((v) => v !== src);
    onChange(next);
    if (thumbnail === src && onThumbnailChange) onThumbnailChange(next[0] ?? "");
  };

  return (
    <div>
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
        {value.map((src, i) => {
          const isThumb = thumbnail === src;
          return (
            <div
              key={`${i}-${src.slice(-24)}`}
              className={cn(
                "group relative aspect-square overflow-hidden rounded-xl border bg-bg",
                isThumb ? "border-accent ring-2 ring-accent/30" : "border-line",
              )}
            >
              <Img src={src} alt={`Product image ${i + 1}`} className="h-full w-full" />
              {isThumb && (
                <span className="absolute left-1.5 top-1.5 rounded-md bg-accent px-1.5 py-0.5 text-[10px] font-semibold text-accent-fg">
                  Thumbnail
                </span>
              )}
              <div className="absolute inset-x-0 bottom-0 flex justify-end gap-1 bg-gradient-to-t from-black/80 to-transparent p-1.5 opacity-0 transition-opacity group-hover:opacity-100">
                {onThumbnailChange && !isThumb && (
                  <button
                    type="button"
                    onClick={() => onThumbnailChange(src)}
                    className="rounded-md bg-white/15 p-1 text-white backdrop-blur hover:bg-accent hover:text-accent-fg"
                    title="Set as thumbnail"
                    aria-label="Set as thumbnail"
                  >
                    <Star className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => remove(src)}
                  className="rounded-md bg-white/15 p-1 text-white backdrop-blur hover:bg-danger"
                  title="Remove"
                  aria-label="Remove image"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
        {value.length < max && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className={cn(
              "flex aspect-square cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed text-muted transition-colors hover:border-accent/50 hover:text-accent",
              error ? "border-danger/60" : "border-line bg-bg/40",
            )}
          >
            {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" />}
            <span className="text-[11px] font-medium">Add images</span>
          </button>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = "";
        }}
      />
    </div>
  );
}
