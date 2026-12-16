"use client";

import { motion } from "framer-motion";
import { LayoutGrid, MoreVertical, Pencil, Plus, Rows3, Search, Tags, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
  Dropdown,
  EmptyState,
  Img,
  Input,
  Modal,
  PageHeader,
  Select,
  Skeleton,
  StatusBadge,
  Switch,
  type Column,
} from "@/components/ui";
import { useSimulatedLoading } from "@/hooks/useSimulatedLoading";
import { logActivity } from "@/store/actions";
import { useCategoryStore, useProductStore } from "@/store/entities";
import { toast } from "@/store/ui";
import type { Category } from "@/types";
import { cn } from "@/utils/cn";
import { formatDate } from "@/utils/format";
import { CategoryForm } from "./CategoryForm";

type SortKey = "name-asc" | "name-desc" | "products" | "newest" | "oldest";

export function CategoriesView() {
  const loading = useSimulatedLoading();
  const categories = useCategoryStore((s) => s.items);
  const update = useCategoryStore((s) => s.update);
  const remove = useCategoryStore((s) => s.remove);
  const products = useProductStore((s) => s.items);

  const [view, setView] = useState<"grid" | "table">("grid");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState<SortKey>("name-asc");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState<Category | null>(null);

  const counts = useMemo(() => {
    const map: Record<string, number> = {};
    products.forEach((p) => {
      map[p.categoryId] = (map[p.categoryId] ?? 0) + 1;
    });
    return map;
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let rows = categories.filter((c) => (!q || `${c.name} ${c.slug} ${c.description}`.toLowerCase().includes(q)));
    if (status) rows = rows.filter((c) => (status === "active" ? c.active : !c.active));
    const sorted = [...rows];
    sorted.sort((a, b) => {
      switch (sort) {
        case "name-desc":
          return b.name.localeCompare(a.name);
        case "products":
          return (counts[b.id] ?? 0) - (counts[a.id] ?? 0);
        case "newest":
          return +new Date(b.createdAt) - +new Date(a.createdAt);
        case "oldest":
          return +new Date(a.createdAt) - +new Date(b.createdAt);
        default:
          return a.name.localeCompare(b.name);
      }
    });
    return sorted;
  }, [categories, search, status, sort, counts]);

  const activeCount = categories.filter((c) => c.active).length;

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = (c: Category) => {
    setEditing(c);
    setFormOpen(true);
  };
  const toggleActive = (c: Category) => {
    update(c.id, { active: !c.active, updatedAt: new Date().toISOString() });
    logActivity("product", `Category “${c.name}” ${c.active ? "deactivated" : "activated"}`);
    toast.success(c.active ? "Category deactivated" : "Category activated", `“${c.name}” is now ${c.active ? "hidden" : "visible"} on the storefront.`);
  };
  const requestDelete = (c: Category) => {
    const n = counts[c.id] ?? 0;
    if (n > 0) {
      toast.warning("Cannot delete category", `${n} product${n > 1 ? "s are" : " is"} assigned to “${c.name}”. Reassign them first.`);
      return;
    }
    setDeleting(c);
  };
  const confirmDelete = () => {
    if (!deleting) return;
    remove(deleting.id);
    logActivity("product", `Category “${deleting.name}” deleted`);
    toast.success("Category deleted", `“${deleting.name}” was removed.`);
    setDeleting(null);
  };

  const menu = (c: Category) => (
    <Dropdown
      trigger={({ toggle }) => (
        <Button variant="ghost" size="icon-sm" onClick={toggle} aria-label={`Actions for ${c.name}`}>
          <MoreVertical className="h-4 w-4" />
        </Button>
      )}
      items={[
        { label: "Edit", icon: <Pencil />, onClick: () => openEdit(c) },
        { label: c.active ? "Deactivate" : "Activate", icon: <Tags />, onClick: () => toggleActive(c) },
        { divider: true, label: "" },
        { label: "Delete", icon: <Trash2 />, danger: true, onClick: () => requestDelete(c) },
      ]}
    />
  );

  const columns: Column<Category>[] = [
    {
      key: "name",
      header: "Category",
      sortValue: (c) => c.name,
      cell: (c) => (
        <div className="flex items-center gap-3">
          <Img src={c.image} alt={c.name} fit="contain" /* was cover (cropped) */ className="h-11 w-11 shrink-0 rounded-xl border border-line bg-white p-0.5" />
          <div className="min-w-0">
            <p className="truncate font-medium text-fg">{c.name}</p>
            <p className="truncate font-mono text-xs text-subtle">/{c.slug}</p>
          </div>
        </div>
      ),
    },
    /* Description column hidden: the category form no longer asks for a description.
    {
      key: "description",
      header: "Description",
      cell: (c) => <p className="line-clamp-2 max-w-sm text-xs text-muted">{c.description}</p>,
    },
    */
    {
      key: "products",
      header: "Products",
      align: "center",
      sortValue: (c) => counts[c.id] ?? 0,
      cell: (c) => (
        <Link href={`/products?category=${c.id}`} className="font-medium text-fg hover:text-accent">
          {counts[c.id] ?? 0}
        </Link>
      ),
    },
    {
      key: "status",
      header: "Status",
      sortValue: (c) => (c.active ? 1 : 0),
      cell: (c) => (
        <div className="flex items-center gap-2.5">
          <Switch size="sm" checked={c.active} onChange={() => toggleActive(c)} />
          <StatusBadge status={c.active ? "active" : "inactive"} />
        </div>
      ),
    },
    { key: "created", header: "Created", sortValue: (c) => +new Date(c.createdAt), cell: (c) => <span className="text-xs text-muted">{formatDate(c.createdAt)}</span> },
    { key: "actions", header: "", align: "right", cell: (c) => menu(c) },
  ];

  return (
    <div>
      <PageHeader
        title="Categories"
        description={`${categories.length} ${categories.length === 1 ? "category" : "categories"} · ${activeCount} active`}
        actions={
          <Button icon={<Plus className="h-4 w-4" />} onClick={openCreate}>
            Add Category
          </Button>
        }
      />

      {/* Toolbar */}
      <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-line bg-card p-4 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
          <div className="w-full sm:w-72">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search categories…"
              leftIcon={<Search />}
              aria-label="Search categories"
              rightSlot={
                search ? (
                  <button type="button" onClick={() => setSearch("")} className="rounded p-1 text-subtle hover:text-fg" aria-label="Clear search">
                    <X className="h-3.5 w-3.5" />
                  </button>
                ) : undefined
              }
            />
          </div>
          <div className="sm:w-40">
            <Select
              aria-label="Filter by status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              placeholder="All statuses"
              options={[
                { label: "Active", value: "active" },
                { label: "Inactive", value: "inactive" },
              ]}
            />
          </div>
          <div className="sm:w-44">
            <Select
              aria-label="Sort categories"
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              options={[
                { label: "Name (A–Z)", value: "name-asc" },
                { label: "Name (Z–A)", value: "name-desc" },
                { label: "Most products", value: "products" },
                { label: "Newest first", value: "newest" },
                { label: "Oldest first", value: "oldest" },
              ]}
            />
          </div>
        </div>
        <div className="flex rounded-xl border border-line bg-bg/60 p-1" role="group" aria-label="View mode">
          {(
            [
              { v: "grid", icon: LayoutGrid, label: "Grid view" },
              { v: "table", icon: Rows3, label: "Table view" },
            ] as const
          ).map(({ v, icon: Icon, label }) => (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              aria-pressed={view === v}
              aria-label={label}
              className={cn(
                "flex h-8 w-9 cursor-pointer items-center justify-center rounded-lg transition-colors",
                view === v ? "bg-accent text-accent-fg" : "text-muted hover:text-fg",
              )}
            >
              <Icon className="h-4 w-4" />
            </button>
          ))}
        </div>
      </div>

      {view === "table" ? (
        <DataTable
          data={filtered}
          columns={columns}
          loading={loading}
          empty={{
            title: "No categories yet",
            description: "Create your first category to organise products.",
            icon: <Tags />,
            action: (
              <Button size="sm" icon={<Plus className="h-4 w-4" />} onClick={openCreate}>
                Add Category
              </Button>
            ),
          }}
        />
      ) : loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="overflow-hidden rounded-2xl border border-line bg-card">
              <Skeleton className="aspect-[16/10] rounded-none" />
              <div className="space-y-2 p-4">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-3/4" />
              </div>
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-line bg-card">
          <EmptyState
            icon={<Tags />}
            title={search || status ? "No matching categories" : "No categories yet"}
            description={search || status ? "Try a different search or filter." : "Create your first category to organise products."}
            action={
              search || status ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setSearch("");
                    setStatus("");
                  }}
                >
                  Clear filters
                </Button>
              ) : (
                <Button size="sm" icon={<Plus className="h-4 w-4" />} onClick={openCreate}>
                  Add Category
                </Button>
              )
            }
          />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {filtered.map((c, i) => (
            <motion.div
              key={c.id}
              layout
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i, 12) * 0.03 }}
              className={cn(
                "group overflow-hidden rounded-2xl border bg-card transition-colors hover:border-accent/30",
                c.active ? "border-line" : "border-line/60 opacity-75",
              )}
            >
              <div className="relative aspect-[16/10] overflow-hidden">
                <Img src={c.image} alt={c.name} fit="contain" /* was cover (cropped) */ className="h-full w-full bg-white transition-transform duration-500 group-hover:scale-105" />
                <div className="absolute inset-0 bg-gradient-to-t from-card via-card/10 to-transparent" />
                <div className="absolute left-3 top-3">
                  <StatusBadge status={c.active ? "active" : "inactive"} className="backdrop-blur" />
                </div>
                <div className="absolute right-2 top-2 rounded-lg bg-black/40 backdrop-blur">{menu(c)}</div>
              </div>
              <div className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate font-semibold text-fg">{c.name}</h3>
                    <p className="truncate font-mono text-xs text-subtle">/{c.slug}</p>
                  </div>
                  <Badge tone="accent">{counts[c.id] ?? 0} {(counts[c.id] ?? 0) === 1 ? "product" : "products"}</Badge>
                </div>
                {/* Description removed from the card (the form no longer asks for one).
                <p className="mt-2 line-clamp-2 min-h-8 text-xs leading-relaxed text-muted">{c.description}</p>
                */}
                <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
                  <Switch size="sm" checked={c.active} onChange={() => toggleActive(c)} label={<span className="text-xs text-muted">Visible</span>} />
                  <Button variant="ghost" size="sm" icon={<Pencil className="h-3.5 w-3.5" />} onClick={() => openEdit(c)}>
                    Edit
                  </Button>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? "Edit category" : "Add category"}
        description={editing ? `Update details for “${editing.name}”.` : "Create a new product category."}
        size="lg"
      >
        <CategoryForm key={editing?.id ?? "new"} initial={editing} onDone={() => setFormOpen(false)} />
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={confirmDelete}
        title={`Delete “${deleting?.name ?? ""}”?`}
        description="This category has no products assigned. It will be permanently removed. This action cannot be undone."
        confirmLabel="Delete category"
      />
    </div>
  );
}
