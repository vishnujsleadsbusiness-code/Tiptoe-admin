"use client";

import { motion } from "framer-motion";
import { ArrowDown, ArrowUp, ExternalLink, GalleryHorizontalEnd, Monitor, Pencil, Plus, Smartphone, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge, Button, Card, ConfirmDialog, EmptyState, PageHeader, Skeleton, Switch, Tabs } from "@/components/ui";
import { useSimulatedLoading } from "@/hooks/useSimulatedLoading";
import { logActivity } from "@/store/actions";
import { useBannerStore } from "@/store/entities";
import { toast } from "@/store/ui";
import type { Banner } from "@/types";
import { cn } from "@/utils/cn";
import { timeAgo } from "@/utils/format";
import { Segmented } from "../settings/shared";
import { BannerFormModal } from "./BannerFormModal";
import { BannerPreview } from "./BannerPreview";

type Filter = "all" | "active" | "inactive";

export function BannersPage() {
  const loading = useSimulatedLoading();
  const banners = useBannerStore((s) => s.items);
  const update = useBannerStore((s) => s.update);
  const remove = useBannerStore((s) => s.remove);

  const [filter, setFilter] = useState<Filter>("all");
  const [mode, setMode] = useState<"desktop" | "mobile">("desktop");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Banner | null>(null);
  const [deleting, setDeleting] = useState<Banner | null>(null);

  const sorted = useMemo(() => [...banners].sort((a, b) => a.order - b.order), [banners]);
  const visible = useMemo(
    () => sorted.filter((b) => (filter === "all" ? true : filter === "active" ? b.active : !b.active)),
    [sorted, filter],
  );
  const activeCount = banners.filter((b) => b.active).length;
  const nextOrder = sorted.length ? sorted[sorted.length - 1].order + 1 : 1;

  const move = (b: Banner, dir: -1 | 1) => {
    const idx = sorted.findIndex((x) => x.id === b.id);
    const other = sorted[idx + dir];
    if (!other) return;
    // Swap display order values (normalise if they were equal).
    const a = b.order === other.order ? b.order + dir : other.order;
    update(b.id, { order: a });
    update(other.id, { order: b.order });
    logActivity("content", `Banner “${b.title}” moved ${dir < 0 ? "up" : "down"}`);
  };

  const toggle = (b: Banner) => {
    update(b.id, { active: !b.active });
    logActivity("content", `Banner “${b.title}” ${b.active ? "deactivated" : "activated"}`);
    toast.success(b.active ? "Banner hidden" : "Banner is live", b.title);
  };

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  return (
    <>
      <PageHeader
        title="Banners"
        description="Manage homepage hero banners and their display order."
        actions={
          <Button icon={<Plus className="h-4 w-4" />} onClick={openCreate}>
            Add banner
          </Button>
        }
      />

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs<Filter>
          value={filter}
          onChange={setFilter}
          tabs={[
            { value: "all", label: "All", count: banners.length },
            { value: "active", label: "Active", count: activeCount },
            { value: "inactive", label: "Inactive", count: banners.length - activeCount },
          ]}
        />
        <Segmented
          value={mode}
          onChange={setMode}
          options={[
            { value: "desktop", label: <span className="inline-flex items-center gap-1.5"><Monitor className="h-3.5 w-3.5" /> Desktop</span> },
            { value: "mobile", label: <span className="inline-flex items-center gap-1.5"><Smartphone className="h-3.5 w-3.5" /> Mobile</span> },
          ]}
        />
      </div>

      {loading ? (
        <div className="grid gap-5 lg:grid-cols-2">
          {Array.from({ length: 4 }, (_, i) => (
            <Card key={i} className="p-4">
              <Skeleton className="aspect-[8/3] w-full rounded-xl" />
              <Skeleton className="mt-4 h-4 w-1/2" />
              <Skeleton className="mt-2 h-3 w-1/3" />
            </Card>
          ))}
        </div>
      ) : visible.length === 0 ? (
        <Card>
          <EmptyState
            icon={<GalleryHorizontalEnd />}
            title={filter === "all" ? "No banners yet" : `No ${filter} banners`}
            description="Banners appear in the storefront hero carousel."
            action={
              <Button size="sm" icon={<Plus className="h-4 w-4" />} onClick={openCreate}>
                Add banner
              </Button>
            }
          />
        </Card>
      ) : (
        <div className={cn("grid gap-5", mode === "desktop" ? "lg:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4")}>
          {visible.map((b, i) => {
            const pos = sorted.findIndex((x) => x.id === b.id);
            return (
              <motion.div key={b.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
                <Card className={cn("overflow-hidden p-4 transition-colors", !b.active && "opacity-75")}>
                  <div className="relative">
                    <BannerPreview
                      mode={mode}
                      title={b.title}
                      subtitle={b.subtitle}
                      description={b.description}
                      buttonLabel={b.buttonLabel}
                      desktopImage={b.desktopImage}
                      mobileImage={b.mobileImage}
                    />
                    <span className="absolute right-3 top-3 rounded-lg bg-black/60 px-2 py-1 text-[11px] font-semibold text-white backdrop-blur">
                      #{b.order}
                    </span>
                  </div>
                  <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="truncate text-sm font-semibold text-fg">{b.title}</h3>
                        <Badge tone={b.active ? "success" : "neutral"} dot>
                          {b.active ? "Live" : "Hidden"}
                        </Badge>
                      </div>
                      <p className="mt-1 flex items-center gap-1 truncate text-xs text-subtle">
                        <ExternalLink className="h-3 w-3" /> {b.buttonLink} · updated {timeAgo(b.updatedAt ?? b.createdAt)}
                      </p>
                    </div>
                    <Switch size="sm" checked={b.active} onChange={() => toggle(b)} />
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon-sm" disabled={pos <= 0} onClick={() => move(b, -1)} aria-label="Move up" title="Move up">
                        <ArrowUp className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon-sm" disabled={pos >= sorted.length - 1} onClick={() => move(b, 1)} aria-label="Move down" title="Move down">
                        <ArrowDown className="h-4 w-4" />
                      </Button>
                    </div>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        icon={<Pencil className="h-3.5 w-3.5" />}
                        onClick={() => {
                          setEditing(b);
                          setFormOpen(true);
                        }}
                      >
                        Edit
                      </Button>
                      <Button variant="ghost" size="sm" className="hover:text-danger" icon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => setDeleting(b)}>
                        Delete
                      </Button>
                    </div>
                  </div>
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}

      <BannerFormModal open={formOpen} banner={editing} nextOrder={nextOrder} onClose={() => setFormOpen(false)} />
      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleting) return;
          remove(deleting.id);
          logActivity("content", `Banner “${deleting.title}” deleted`);
          toast.success("Banner deleted", deleting.title);
          setDeleting(null);
        }}
        title="Delete this banner?"
        description={`“${deleting?.title ?? ""}” will be removed from the homepage carousel.`}
      />
    </>
  );
}
