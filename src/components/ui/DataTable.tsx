"use client";

import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown, FilterX, Search, X } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { useDebounce } from "@/hooks/useDebounce";
import { useSettingsStore } from "@/store/settings";
import { cn } from "@/utils/cn";
import { Button } from "./Button";
import { Checkbox, Input, Select } from "./form";
import { EmptyState, Skeleton } from "./states";

export interface Column<T> {
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  sortValue?: (row: T) => string | number;
  align?: "left" | "right" | "center";
  className?: string;
  headerClassName?: string;
  /** Hide this column in the desktop table below a screen width (it still shows in the phone card view). */
  hideBelow?: "lg" | "xl" | "2xl" | "3xl";
}

const HIDE_BELOW = { lg: "hidden lg:table-cell", xl: "hidden xl:table-cell", "2xl": "hidden 2xl:table-cell", "3xl": "hidden 3xl:table-cell" } as const;
const hideClass = (c: { hideBelow?: keyof typeof HIDE_BELOW }) => (c.hideBelow ? HIDE_BELOW[c.hideBelow] : undefined);

export interface FilterDef<T> {
  key: string;
  label: string;
  options: { label: string; value: string }[];
  predicate: (row: T, value: string) => boolean;
}

interface DataTableProps<T> {
  /** Narrowest the desktop table may get before it scrolls sideways (px). */
  minTableWidth?: number;
  data: T[];
  columns: Column<T>[];
  rowKey?: (row: T) => string;
  searchText?: (row: T) => string;
  searchPlaceholder?: string;
  initialSearch?: string;
  filters?: FilterDef<T>[];
  initialFilters?: Record<string, string>;
  extraFilter?: (row: T) => boolean;
  toolbar?: ReactNode;
  pageSize?: number;
  selectable?: boolean;
  bulkActions?: (ids: string[], clear: () => void) => ReactNode;
  onRowClick?: (row: T) => void;
  loading?: boolean;
  initialSort?: { key: string; dir: "asc" | "desc" };
  empty?: { title: string; description?: string; action?: ReactNode; icon?: ReactNode };
  className?: string;
}

const alignClass = { left: "text-left", right: "text-right", center: "text-center" };

export function DataTable<T extends { id: string }>({
  minTableWidth = 720,
  data,
  columns,
  rowKey = (r) => r.id,
  searchText,
  searchPlaceholder = "Search…",
  initialSearch = "",
  filters = [],
  initialFilters = {},
  extraFilter,
  toolbar,
  pageSize: initialPageSize = 10,
  selectable,
  bulkActions,
  onRowClick,
  loading,
  initialSort,
  empty,
  className,
}: DataTableProps<T>) {
  const compact = useSettingsStore((s) => s.settings.theme.compactTables);
  const [search, setSearch] = useState(initialSearch);
  const debounced = useDebounce(search, 200);
  const [filterValues, setFilterValues] = useState<Record<string, string>>(initialFilters);
  const [sort, setSort] = useState<{ key: string; dir: "asc" | "desc" } | null>(initialSort ?? null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const filtered = useMemo(() => {
    const q = debounced.trim().toLowerCase();
    let rows = data;
    if (q && searchText) rows = rows.filter((r) => searchText(r).toLowerCase().includes(q));
    for (const f of filters) {
      const v = filterValues[f.key];
      if (v) rows = rows.filter((r) => f.predicate(r, v));
    }
    if (extraFilter) rows = rows.filter(extraFilter);
    if (sort) {
      const col = columns.find((c) => c.key === sort.key);
      if (col?.sortValue) {
        const get = col.sortValue;
        rows = [...rows].sort((a, b) => {
          const va = get(a);
          const vb = get(b);
          const cmp = typeof va === "number" && typeof vb === "number" ? va - vb : String(va).localeCompare(String(vb), undefined, { numeric: true });
          return sort.dir === "asc" ? cmp : -cmp;
        });
      }
    }
    return rows;
  }, [data, debounced, searchText, filters, filterValues, extraFilter, sort, columns]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const current = Math.min(page, pageCount);
  const pageRows = filtered.slice((current - 1) * pageSize, current * pageSize);

  const validIds = useMemo(() => new Set(data.map(rowKey)), [data, rowKey]);
  const selectedIds = [...selected].filter((id) => validIds.has(id));
  const pageIds = pageRows.map(rowKey);
  const allPageSelected = pageIds.length > 0 && pageIds.every((id) => selected.has(id));
  const somePageSelected = pageIds.some((id) => selected.has(id));
  const activeFilterCount = Object.values(filterValues).filter(Boolean).length + (search ? 1 : 0);

  const toggleSort = (key: string) => {
    setSort((s) => (s?.key !== key ? { key, dir: "asc" } : s.dir === "asc" ? { key, dir: "desc" } : null));
  };
  const toggleRow = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const togglePage = () =>
    setSelected((s) => {
      const n = new Set(s);
      if (allPageSelected) pageIds.forEach((id) => n.delete(id));
      else pageIds.forEach((id) => n.add(id));
      return n;
    });
  const clearSelection = () => setSelected(new Set());
  const clearFilters = () => {
    setSearch("");
    setFilterValues({});
    setPage(1);
  };

  const cellPad = compact ? "px-4 py-2" : "px-4 py-3.5";
  const colSpan = columns.length + (selectable ? 1 : 0);

  // Mobile card layout: first column is the headline, "actions" sits top-right, the rest become label/value pairs.
  const actionsCol = columns.find((c) => c.key === "actions");
  const primaryCol = columns.find((c) => c !== actionsCol);
  const detailCols = columns.filter((c) => c !== actionsCol && c !== primaryCol);
  const sortable = columns.filter((c) => c.sortValue);
  const headerText = (c: Column<T>) => (typeof c.header === "string" && c.header ? c.header : c.key.replace(/^\w/, (m) => m.toUpperCase()));

  return (
    <div className={cn("overflow-hidden rounded-2xl border border-line bg-card", className)}>
      {/* Toolbar */}
      <div className="flex flex-col gap-3 border-b border-line p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          {searchText && (
            <div className="w-full sm:w-72">
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={searchPlaceholder}
                leftIcon={<Search />}
                aria-label="Search table"
                rightSlot={
                  search ? (
                    <button type="button" onClick={() => setSearch("")} className="rounded p-1 text-subtle hover:text-fg" aria-label="Clear search">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  ) : undefined
                }
              />
            </div>
          )}
          {filters.map((f) => (
            <div key={f.key} className="w-[calc(50%-0.25rem)] min-w-0 sm:w-auto sm:min-w-40">
              <Select
                aria-label={f.label}
                value={filterValues[f.key] ?? ""}
                onChange={(e) => {
                  setFilterValues((v) => ({ ...v, [f.key]: e.target.value }));
                  setPage(1);
                }}
                placeholder={`All ${f.label}`}
                options={f.options}
              />
            </div>
          ))}
          {activeFilterCount > 0 && (
            <Button variant="ghost" size="sm" onClick={clearFilters} icon={<FilterX className="h-3.5 w-3.5" />}>
              Clear
            </Button>
          )}
        </div>
        {toolbar && <div className="flex flex-wrap items-center gap-2">{toolbar}</div>}
      </div>

      {/* Bulk bar */}
      {selectable && selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-accent/5 px-4 py-2.5">
          <p className="text-sm text-fg">
            <span className="font-semibold text-accent">{selectedIds.length}</span> selected
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {bulkActions?.(selectedIds, clearSelection)}
            <Button variant="ghost" size="sm" onClick={clearSelection}>
              Deselect
            </Button>
          </div>
        </div>
      )}

      {/* Table */}
      {/* Mobile: stacked cards */}
      <div className="md:hidden">
        {(sortable.length > 0 || selectable) && !loading && pageRows.length > 0 && (
          <div className="flex items-center gap-3 border-b border-line bg-bg/40 px-4 py-2.5">
            {selectable && (
              <Checkbox
                checked={allPageSelected}
                indeterminate={!allPageSelected && somePageSelected}
                onChange={togglePage}
                aria-label="Select all on page"
              />
            )}
            {sortable.length > 0 && (
              <label className="ml-auto flex min-w-0 items-center gap-2 text-xs text-subtle">
                Sort
                <select
                  value={sort ? `${sort.key}:${sort.dir}` : ""}
                  onChange={(e) => {
                    const [key, dir] = e.target.value.split(":");
                    setSort(key ? { key, dir: dir as "asc" | "desc" } : null);
                    setPage(1);
                  }}
                  className="h-8 min-w-0 max-w-48 cursor-pointer truncate rounded-lg border border-line bg-bg px-2 text-xs text-fg focus:outline-none [&>option]:bg-card"
                >
                  <option value="">Default</option>
                  {sortable.flatMap((c) => [
                    <option key={`${c.key}:asc`} value={`${c.key}:asc`}>
                      {headerText(c)} ↑
                    </option>,
                    <option key={`${c.key}:desc`} value={`${c.key}:desc`}>
                      {headerText(c)} ↓
                    </option>,
                  ])}
                </select>
              </label>
            )}
          </div>
        )}
        {loading ? (
          <ul className="divide-y divide-line/60">
            {Array.from({ length: Math.min(pageSize, 4) }, (_, i) => (
              <li key={i} className="space-y-3 p-4">
                <Skeleton className="h-4 w-2/3" />
                <div className="grid grid-cols-2 gap-3">
                  <Skeleton className="h-3 w-20" />
                  <Skeleton className="h-3 w-16" />
                </div>
              </li>
            ))}
          </ul>
        ) : pageRows.length === 0 ? (
          <EmptyState
            title={activeFilterCount ? "No matching results" : (empty?.title ?? "Nothing here yet")}
            description={activeFilterCount ? "Try adjusting your search or filters." : empty?.description}
            icon={empty?.icon}
            action={
              activeFilterCount ? (
                <Button variant="secondary" size="sm" onClick={clearFilters}>
                  Clear filters
                </Button>
              ) : (
                empty?.action
              )
            }
          />
        ) : (
          <ul className="divide-y divide-line/60">
            {pageRows.map((row) => {
              const id = rowKey(row);
              const isSel = selected.has(id);
              return (
                <li
                  key={id}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={cn("p-4 transition-colors", isSel ? "bg-accent/[0.04]" : "active:bg-card-2/60", onRowClick && "cursor-pointer")}
                >
                  <div className="flex items-start gap-3">
                    {selectable && (
                      <span className="pt-0.5" onClick={(e) => e.stopPropagation()}>
                        <Checkbox checked={isSel} onChange={() => toggleRow(id)} aria-label="Select row" />
                      </span>
                    )}
                    <div className="min-w-0 flex-1 text-sm text-fg">{primaryCol?.cell(row)}</div>
                    {actionsCol && (
                      <div className="shrink-0" onClick={(e) => e.stopPropagation()}>
                        {actionsCol.cell(row)}
                      </div>
                    )}
                  </div>
                  {detailCols.length > 0 && (
                    <dl className={cn("mt-3 grid grid-cols-2 gap-x-4 gap-y-3", selectable && "pl-7")}>
                      {detailCols.map((c) => (
                        <div key={c.key} className="min-w-0">
                          <dt className="text-[10px] font-semibold uppercase tracking-wider text-subtle">{c.header}</dt>
                          <dd className="mt-1 min-w-0 break-words text-sm text-fg">{c.cell(row)}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Desktop / tablet: table */}
      {/* relative: keeps absolutely positioned bits (the visually hidden checkbox inputs) inside the scroll area, so a wide table never widens the page */}
      <div className="relative hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-sm" style={{ minWidth: minTableWidth }}>
          <thead>
            <tr className="border-b border-line bg-bg/40">
              {selectable && (
                <th className="w-10 px-4 py-3">
                  <Checkbox
                    checked={allPageSelected}
                    indeterminate={!allPageSelected && somePageSelected}
                    onChange={togglePage}
                    aria-label="Select all rows on this page"
                  />
                </th>
              )}
              {columns.map((c) => {
                const active = sort?.key === c.key;
                return (
                  <th
                    key={c.key}
                    scope="col"
                    className={cn(
                      "whitespace-nowrap px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-subtle",
                      alignClass[c.align ?? "left"],
                      c.headerClassName,
                      hideClass(c),
                    )}
                  >
                    {c.sortValue ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(c.key)}
                        className={cn("inline-flex cursor-pointer items-center gap-1 uppercase transition-colors hover:text-fg", active && "text-fg")}
                      >
                        {c.header}
                        {active ? (
                          sort.dir === "asc" ? (
                            <ArrowUp className="h-3 w-3 text-accent" />
                          ) : (
                            <ArrowDown className="h-3 w-3 text-accent" />
                          )
                        ) : (
                          <ChevronsUpDown className="h-3 w-3 opacity-50" />
                        )}
                      </button>
                    ) : (
                      c.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: Math.min(pageSize, 6) }, (_, i) => (
                <tr key={i} className="border-b border-line/60">
                  {selectable && (
                    <td className={cellPad}>
                      <Skeleton className="h-4 w-4" />
                    </td>
                  )}
                  {columns.map((c, j) => (
                    <td key={c.key} className={cn(cellPad, hideClass(c))}>
                      <Skeleton className={cn("h-4", j === 0 ? "w-40" : "w-20")} />
                    </td>
                  ))}
                </tr>
              ))
            ) : pageRows.length === 0 ? (
              <tr>
                <td colSpan={colSpan}>
                  <EmptyState
                    title={activeFilterCount ? "No matching results" : (empty?.title ?? "Nothing here yet")}
                    description={activeFilterCount ? "Try adjusting your search or filters." : empty?.description}
                    icon={empty?.icon}
                    action={
                      activeFilterCount ? (
                        <Button variant="secondary" size="sm" onClick={clearFilters}>
                          Clear filters
                        </Button>
                      ) : (
                        empty?.action
                      )
                    }
                  />
                </td>
              </tr>
            ) : (
              pageRows.map((row) => {
                const id = rowKey(row);
                const isSel = selected.has(id);
                return (
                  <tr
                    key={id}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    className={cn(
                      "border-b border-line/60 transition-colors last:border-0",
                      isSel ? "bg-accent/[0.04]" : "hover:bg-card-2/60",
                      onRowClick && "cursor-pointer",
                    )}
                  >
                    {selectable && (
                      <td className={cellPad} onClick={(e) => e.stopPropagation()}>
                        <Checkbox checked={isSel} onChange={() => toggleRow(id)} aria-label="Select row" />
                      </td>
                    )}
                    {columns.map((c) => (
                      <td key={c.key} className={cn(cellPad, "align-middle text-fg", alignClass[c.align ?? "left"], c.className, hideClass(c))}>
                        {c.cell(row)}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Footer / pagination */}
      {!loading && filtered.length > 0 && (
        <div className="flex flex-col gap-3 border-t border-line px-4 py-3 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span>
              Showing <span className="font-medium text-fg">{(current - 1) * pageSize + 1}</span>–
              <span className="font-medium text-fg">{Math.min(current * pageSize, filtered.length)}</span> of{" "}
              <span className="font-medium text-fg">{filtered.length}</span>
            </span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="h-7 cursor-pointer rounded-lg border border-line bg-bg px-2 text-xs text-fg focus:outline-none [&>option]:bg-card"
              aria-label="Rows per page"
            >
              {[5, 10, 20, 50].map((n) => (
                <option key={n} value={n}>
                  {n} / page
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon-sm" disabled={current <= 1} onClick={() => setPage(current - 1)} aria-label="Previous page">
              <ChevronLeft className="h-4 w-4" />
            </Button>
            {pageNumbers(current, pageCount).map((p, i) =>
              p === "…" ? (
                <span key={`e${i}`} className="px-1.5 text-subtle">
                  …
                </span>
              ) : (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPage(p)}
                  className={cn(
                    "h-8 min-w-8 cursor-pointer rounded-lg px-2 text-xs font-medium transition-colors",
                    p === current ? "bg-accent text-accent-fg" : "text-muted hover:bg-card-2 hover:text-fg",
                  )}
                  aria-current={p === current ? "page" : undefined}
                >
                  {p}
                </button>
              ),
            )}
            <Button variant="ghost" size="icon-sm" disabled={current >= pageCount} onClick={() => setPage(current + 1)} aria-label="Next page">
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function pageNumbers(current: number, total: number): (number | "…")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const set = new Set([1, total, current - 1, current, current + 1].filter((n) => n >= 1 && n <= total));
  const sorted = [...set].sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  sorted.forEach((n, i) => {
    if (i > 0 && n - sorted[i - 1] > 1) out.push("…");
    out.push(n);
  });
  return out;
}
