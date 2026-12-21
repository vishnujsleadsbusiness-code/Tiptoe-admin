"use client";

import { IndianRupee, Pencil, Plus, Receipt, TrendingDown, TrendingUp, Wallet } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import {
  Badge,
  Button,
  DataTable,
  Input,
  PageHeader,
  StatCard,
  type Column,
  type FilterDef,
} from "@/components/ui";
import { useCurrency } from "@/hooks/useCurrency";
import { useSimulatedLoading } from "@/hooks/useSimulatedLoading";
import { saleLines, summarizeProfit } from "@/lib/analytics";
import { useExpenseStore, useOrderStore } from "@/store/entities";
import { EXPENSE_CATEGORIES, type Expense } from "@/types";
import { cn } from "@/utils/cn";
import { formatDate, toDateInput } from "@/utils/format";
import { ExpenseFormModal } from "./ExpenseFormModal";

const DATE_PRESETS = [
  { label: "Today", key: "today" },
  { label: "7D", key: "7d" },
  { label: "30D", key: "30d" },
  { label: "This Month", key: "month" },
  { label: "All", key: "all" },
] as const;

type PresetKey = (typeof DATE_PRESETS)[number]["key"];

function presetRange(key: PresetKey) {
  const now = new Date();
  const today = toDateInput(now);
  if (key === "all") return { from: "", to: "" };
  if (key === "today") return { from: today, to: today };
  if (key === "7d") return { from: toDateInput(new Date(Date.now() - 6 * 86_400_000)), to: today };
  if (key === "30d") return { from: toDateInput(new Date(Date.now() - 29 * 86_400_000)), to: today };
  const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  return { from: toDateInput(firstOfMonth), to: today };
}

export function ExpensesView() {
  const fmt = useCurrency();
  const loading = useSimulatedLoading();
  const expenses = useExpenseStore((s) => s.items);
  const orders = useOrderStore((s) => s.items);

  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);

  const openAdd = () => {
    setEditing(null);
    setModalOpen(true);
  };
  const openEdit = useCallback((exp: Expense) => {
    setEditing(exp);
    setModalOpen(true);
  }, []);

  const inDateRange = useCallback(
    (day: string) => {
      if (from && day < from) return false;
      if (to && day > to) return false;
      return true;
    },
    [from, to],
  );

  // Expenses and Orders filtered by the exact same local date range.
  const rangedExpenses = useMemo(() => expenses.filter((e) => inDateRange(e.date)), [expenses, inDateRange]);

  const profitSummary = useMemo(() => {
    const rangedOrders = orders.filter((o) => inDateRange(toDateInput(new Date(o.createdAt))));
    return summarizeProfit(saleLines(rangedOrders));
  }, [orders, inDateRange]);

  const totals = useMemo(() => {
    const totalExpense = rangedExpenses.reduce((a, e) => a + e.amount, 0);
    const totalProfit = profitSummary.profit;
    const netProfit = totalProfit - totalExpense;
    const avgExpense = rangedExpenses.length ? totalExpense / rangedExpenses.length : 0;
    return { totalProfit, totalExpense, netProfit, avgExpense, count: rangedExpenses.length };
  }, [rangedExpenses, profitSummary.profit]);

  const signedMoney = (n: number) => (n < 0 ? `−${fmt(Math.abs(n))}` : fmt(n));

  const filters = useMemo<FilterDef<Expense>[]>(() => {
    const usedCats = [...new Set([...EXPENSE_CATEGORIES, ...expenses.map((e) => e.category)])];
    const methods = [...new Set(expenses.map((e) => e.paymentMethod))].sort();
    return [
      { key: "category", label: "Categories", options: usedCats.map((c) => ({ label: c, value: c })), predicate: (e, v) => e.category === v },
      { key: "method", label: "Payments", options: methods.map((m) => ({ label: m, value: m })), predicate: (e, v) => e.paymentMethod === v },
    ];
  }, [expenses]);

  const columns = useMemo<Column<Expense>[]>(
    () => [
      {
        key: "date",
        header: "Date",
        sortValue: (e) => `${e.date}-${e.createdAt}`,
        cell: (e) => <span className="whitespace-nowrap text-sm text-fg">{formatDate(`${e.date}T00:00:00`)}</span>,
      },
      {
        key: "title",
        header: "Expense",
        sortValue: (e) => e.title,
        cell: (e) => (
          <div className="min-w-0">
            <p className="truncate font-medium text-fg">{e.title}</p>
            {e.note && <p className="max-w-72 truncate text-xs text-subtle">{e.note}</p>}
          </div>
        ),
      },
      {
        key: "category",
        header: "Category",
        sortValue: (e) => e.category,
        cell: (e) => <Badge tone="neutral">{e.category}</Badge>,
      },
      {
        key: "method",
        header: "Payment",
        sortValue: (e) => e.paymentMethod,
        cell: (e) => <span className="whitespace-nowrap text-xs text-muted">{e.paymentMethod}</span>,
      },
      {
        key: "amount",
        header: "Amount",
        align: "right",
        sortValue: (e) => e.amount,
        cell: (e) => <span className="whitespace-nowrap font-semibold tabular-nums text-danger">−{fmt(e.amount)}</span>,
      },
      {
        key: "actions",
        header: "",
        align: "right",
        cell: (e) => (
          <div onClick={(ev) => ev.stopPropagation()} className="inline-flex items-center">
            <Button variant="ghost" size="icon-sm" title="Edit expense" aria-label={`Edit ${e.title}`} onClick={() => openEdit(e)}>
              <Pencil className="h-4 w-4" />
            </Button>
          </div>
        ),
      },
    ],
    [fmt, openEdit],
  );

  const periodLabel = !from && !to ? "All time" : from && to ? (from === to ? formatDate(`${from}T00:00:00`) : `${formatDate(`${from}T00:00:00`)} – ${formatDate(`${to}T00:00:00`)}`) : from ? `From ${formatDate(`${from}T00:00:00`)}` : `Up to ${formatDate(`${to}T00:00:00`)}`;

  return (
    <div>
      <PageHeader
        title="Expenses"
        description="Track store expenses and see net profit after deducting expenses."
        actions={
          <Button icon={<Plus className="h-4 w-4" />} onClick={openAdd}>
            Add Expense
          </Button>
        }
      />

      {/* Date range filter bar — filters Total Profit, Total Expenses, Net Profit and the table together */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-card px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-line bg-bg/60 p-1" role="group" aria-label="Date range preset">
            {DATE_PRESETS.map((p) => {
              const r = presetRange(p.key);
              const active = from === r.from && to === r.to;
              return (
                <button
                  key={p.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setFrom(r.from);
                    setTo(r.to);
                  }}
                  className={cn(
                    "cursor-pointer whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-medium transition-colors",
                    active ? "bg-accent text-accent-fg" : "text-muted hover:text-fg",
                  )}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
          <Input type="date" aria-label="From date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className="w-36" />
          <span className="text-xs text-subtle">to</span>
          <Input type="date" aria-label="To date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className="w-36" />
          {(from || to) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setFrom("");
                setTo("");
              }}
            >
              Reset
            </Button>
          )}
        </div>
        <p className="text-xs text-subtle">
          Showing: <span className="font-medium text-fg">{periodLabel}</span>
        </p>
      </div>

      {/* Profit & Expense KPI summary */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          index={0}
          label="Total Profit"
          value={signedMoney(totals.totalProfit)}
          icon={<TrendingUp />}
          tone="info"
          hint={`${profitSummary.orders} order${profitSummary.orders === 1 ? "" : "s"} · before expenses`}
        />
        <StatCard
          index={1}
          label="Total Expenses"
          value={fmt(totals.totalExpense)}
          icon={<TrendingDown />}
          tone="danger"
          hint={`${totals.count} expense${totals.count === 1 ? "" : "s"}`}
        />
        <StatCard
          index={2}
          label="Net Profit"
          value={
            <span className={totals.netProfit < 0 ? "text-danger" : "text-success"}>
              {signedMoney(totals.netProfit)}
            </span>
          }
          icon={<IndianRupee />}
          tone={totals.netProfit < 0 ? "danger" : "success"}
          highlight
          hint="Total profit − expenses"
        />
        <StatCard
          index={3}
          label="Average Expense"
          value={fmt(totals.avgExpense)}
          icon={<Receipt />}
          tone="violet"
          hint={totals.count ? `across ${totals.count} entr${totals.count === 1 ? "y" : "ies"}` : "No entries in range"}
        />
      </div>

      {/* Expenses List (Add & Edit only) */}
      <DataTable<Expense>
        data={rangedExpenses}
        columns={columns}
        loading={loading}
        searchText={(e) => `${e.title} ${e.category} ${e.paymentMethod} ${e.note ?? ""}`}
        searchPlaceholder="Search expense title, category, payment, note…"
        filters={filters}
        initialSort={{ key: "date", dir: "desc" }}
        onRowClick={(e) => openEdit(e)}
        empty={{
          title: from || to ? "No expenses in this date range" : "No expenses recorded yet",
          description: from || to ? "Try another date range or add a new expense." : "Click Add Expense to record rent, salaries, utilities or other store costs.",
          icon: <Wallet />,
          action: (
            <Button size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={openAdd}>
              Add Expense
            </Button>
          ),
        }}
      />

      <ExpenseFormModal
        expense={editing}
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
      />
    </div>
  );
}
