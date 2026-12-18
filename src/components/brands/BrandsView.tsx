"use client";

import { Award, MoreVertical, Pencil, Plus, Power, Trash2 } from "lucide-react";
// import { Award, ExternalLink, MoreVertical, Package, Pencil, Plus, Power, Trash2 } from "lucide-react"; // ExternalLink, Package: only the hidden Website column and Linked Products card used them
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Button,
  ConfirmDialog,
  DataTable,
  Dropdown,
  Img,
  Modal,
  PageHeader,
  StatCard,
  StatusBadge,
  Switch,
  type Column,
  type FilterDef,
} from "@/components/ui";
import { useCurrency } from "@/hooks/useCurrency";
import { useSimulatedLoading } from "@/hooks/useSimulatedLoading";
import { logActivity } from "@/store/actions";
import { useBrandStore, useProductStore } from "@/store/entities";
import { toast } from "@/store/ui";
import type { Brand } from "@/types";
import { formatDate } from "@/utils/format";
import { BRAND_COUNTRIES, BrandForm } from "./BrandForm";

export function BrandsView() {
  const loading = useSimulatedLoading();
  const fmt = useCurrency();
  const brands = useBrandStore((s) => s.items);
  const update = useBrandStore((s) => s.update);
  const remove = useBrandStore((s) => s.remove);
  const products = useProductStore((s) => s.items);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Brand | null>(null);
  const [deleting, setDeleting] = useState<Brand | null>(null);

  const stats = useMemo(() => {
    const map: Record<string, { count: number; units: number; revenue: number }> = {};
    products.forEach((p) => {
      const s = (map[p.brandId] ??= { count: 0, units: 0, revenue: 0 });
      s.count += 1;
      s.units += p.sold;
      s.revenue += p.sold * (p.discountPrice ?? p.price);
    });
    return map;
  }, [products]);

  const activeCount = brands.filter((b) => b.active).length;
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- the Top Brand card is hidden (kept for when it comes back)
  const topBrand = useMemo(() => {
    let best: Brand | null = null;
    let rev = -1;
    brands.forEach((b) => {
      const r = stats[b.id]?.revenue ?? 0;
      if (r > rev) {
        rev = r;
        best = b;
      }
    });
    return best as Brand | null;
  }, [brands, stats]);

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = (b: Brand) => {
    setEditing(b);
    setFormOpen(true);
  };
  const toggleActive = (b: Brand) => {
    update(b.id, { active: !b.active, updatedAt: new Date().toISOString() });
    logActivity("product", `Brand “${b.name}” ${b.active ? "deactivated" : "activated"}`);
    toast.success(b.active ? "Brand deactivated" : "Brand activated", `“${b.name}” is now ${b.active ? "inactive" : "active"}.`);
  };
  const requestDelete = (b: Brand) => {
    const n = stats[b.id]?.count ?? 0;
    if (n > 0) {
      toast.warning("Cannot delete brand", `${n} product${n > 1 ? "s are" : " is"} linked to “${b.name}”. Reassign or delete them first.`);
      return;
    }
    setDeleting(b);
  };
  const confirmDelete = () => {
    if (!deleting) return;
    remove(deleting.id);
    logActivity("product", `Brand “${deleting.name}” deleted`);
    toast.success("Brand deleted", `“${deleting.name}” was removed.`);
    setDeleting(null);
  };

  const columns: Column<Brand>[] = [
    {
      key: "name",
      header: "Brand",
      sortValue: (b) => b.name,
      cell: (b) => (
        <div className="flex items-center gap-3">
          <Img src={b.logo} alt={`${b.name} logo`} fit="contain" /* was cover (cropped) */ className="h-11 w-11 shrink-0 rounded-xl border border-line bg-white p-0.5" />
          <div className="min-w-0">
            <p className="truncate font-medium text-fg">{b.name}</p>
            <p className="truncate font-mono text-xs text-subtle">/{b.slug}</p>
          </div>
        </div>
      ),
    },
    /* Description column hidden: the brand form no longer asks for a description.
    {
      key: "description",
      header: "Description",
      hideBelow: "3xl",
      cell: (b) => <p className="line-clamp-2 max-w-xs text-xs text-muted">{b.description}</p>,
    },
    */
    { key: "country", header: "Country", hideBelow: "2xl", sortValue: (b) => b.country ?? "", cell: (b) => <span className="text-sm text-muted">{b.country || "—"}</span> },
    {
      key: "products",
      header: "Products",
      align: "center",
      sortValue: (b) => stats[b.id]?.count ?? 0,
      cell: (b) => (
        <Link href={`/products?brand=${b.id}`} className="font-medium text-fg hover:text-accent">
          {stats[b.id]?.count ?? 0}
        </Link>
      ),
    },
    {
      key: "revenue",
      header: "Est. Revenue",
      align: "right",
      sortValue: (b) => stats[b.id]?.revenue ?? 0,
      cell: (b) => (
        <div className="text-right">
          <p className="font-medium tabular-nums text-fg">{fmt(stats[b.id]?.revenue ?? 0, { compact: true })}</p>
          <p className="text-[11px] text-subtle">{stats[b.id]?.units ?? 0} units sold</p>
        </div>
      ),
    },
    /* Website column hidden (the website field is hidden in the brand form too).
    {
      key: "website",
      header: "Website",
      hideBelow: "xl",
      cell: (b) =>
        b.website ? (
          <a href={b.website} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-40 items-center gap-1 truncate text-xs text-muted hover:text-accent">
            {b.website.replace(/^https?:\/\/(www\.)?/, "")}
            <ExternalLink className="h-3 w-3 shrink-0" />
          </a>
        ) : (
          <span className="text-xs text-subtle">—</span>
        ),
    },
    */
    {
      key: "status",
      header: "Status",
      sortValue: (b) => (b.active ? 1 : 0),
      cell: (b) => (
        <div className="flex items-center gap-2.5">
          <Switch size="sm" checked={b.active} onChange={() => toggleActive(b)} />
          <StatusBadge status={b.active ? "active" : "inactive"} />
        </div>
      ),
    },
    { key: "created", header: "Added", hideBelow: "3xl", sortValue: (b) => +new Date(b.createdAt), cell: (b) => <span className="text-xs text-muted">{formatDate(b.createdAt)}</span> },
    {
      key: "actions",
      header: "",
      align: "right",
      cell: (b) => (
        <Dropdown
          trigger={({ toggle }) => (
            <Button variant="ghost" size="icon-sm" onClick={toggle} aria-label={`Actions for ${b.name}`}>
              <MoreVertical className="h-4 w-4" />
            </Button>
          )}
          items={[
            { label: "Edit", icon: <Pencil />, onClick: () => openEdit(b) },
            { label: b.active ? "Deactivate" : "Activate", icon: <Power />, onClick: () => toggleActive(b) },
            { divider: true, label: "" },
            { label: "Delete", icon: <Trash2 />, danger: true, onClick: () => requestDelete(b) },
          ]}
        />
      ),
    },
  ];

  const filters: FilterDef<Brand>[] = [
    {
      key: "status",
      label: "Statuses",
      options: [
        { label: "Active", value: "active" },
        { label: "Inactive", value: "inactive" },
      ],
      predicate: (b, v) => (v === "active" ? b.active : !b.active),
    },
    {
      key: "country",
      label: "Countries",
      options: BRAND_COUNTRIES.filter((c) => brands.some((b) => b.country === c)).map((c) => ({ label: c, value: c })),
      predicate: (b, v) => b.country === v,
    },
  ];

  return (
    <div>
      <PageHeader
        title="Brands"
        description="Manage the footwear labels available in your catalog."
        actions={
          <Button icon={<Plus className="h-4 w-4" />} onClick={openCreate}>
            Add Brand
          </Button>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4" /* was xl:grid-cols-4 (4 cards) */>
        <StatCard index={0} label="Total Brands" value={brands.length} icon={<Award />} tone="accent" highlight />
        <StatCard index={1} label="Active Brands" value={activeCount} icon={<Power />} tone="success" hint={`${brands.length - activeCount} inactive`} />
        {/* Linked Products and Top Brand cards hidden (not needed).
        <StatCard index={2} label="Linked Products" value={products.length} icon={<Package />} tone="info" />
        <StatCard
          index={3}
          label="Top Brand"
          value={topBrand?.name ?? "—"}
          icon={<Award />}
          tone="violet"
          hint={topBrand ? `${fmt(stats[topBrand.id]?.revenue ?? 0, { compact: true })} est. revenue` : undefined}
        />
        */}
      </div>

      <DataTable
        data={brands}
        columns={columns}
        loading={loading}
        searchText={(b) => `${b.name} ${b.slug} ${b.description} ${b.country ?? ""}`}
        searchPlaceholder="Search brands…"
        filters={filters}
        initialSort={{ key: "name", dir: "asc" }}
        empty={{
          title: "No brands yet",
          description: "Add your first brand to start building the catalog.",
          icon: <Award />,
          action: (
            <Button size="sm" icon={<Plus className="h-4 w-4" />} onClick={openCreate}>
              Add Brand
            </Button>
          ),
        }}
      />

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? "Edit brand" : "Add brand"}
        description={editing ? `Update details for “${editing.name}”.` : "Register a new footwear brand."}
        size="lg"
      >
        <BrandForm key={editing?.id ?? "new"} initial={editing} onDone={() => setFormOpen(false)} />
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={confirmDelete}
        title={`Delete “${deleting?.name ?? ""}”?`}
        description="This brand has no linked products and will be permanently removed. This action cannot be undone."
        confirmLabel="Delete brand"
      />
    </div>
  );
}
