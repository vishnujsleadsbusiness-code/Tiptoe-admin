"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Save } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button, Field, Input, Modal, Select, Textarea } from "@/components/ui";
import { useExpenseStore } from "@/store/entities";
import { toast } from "@/store/ui";
import { EXPENSE_CATEGORIES, type Expense, type PaymentMethod } from "@/types";
import { toDateInput } from "@/utils/format";
import { uid } from "@/utils/helpers";

const EXPENSE_PAYMENT_METHODS: PaymentMethod[] = ["Cash", "UPI", "Card", "Net Banking", "Wallet"];

const schema = z.object({
  title: z.string().trim().min(2, "Enter an expense title").max(100, "Keep the title under 100 characters"),
  category: z.string().min(1, "Select a category"),
  amount: z
    .number({ error: "Enter an amount" })
    .positive("Amount must be greater than 0")
    .max(10_000_000, "Amount looks too high"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a valid date"),
  paymentMethod: z.enum(["Cash", "UPI", "Card", "Net Banking", "Wallet"]),
  note: z.string().trim().max(300, "Keep the note under 300 characters"),
});

type Values = z.infer<typeof schema>;

interface Props {
  expense: Expense | null;
  open: boolean;
  onClose: () => void;
}

export function ExpenseFormModal({ expense, open, onClose }: Props) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      title={expense ? "Edit Expense" : "Add Expense"}
      description={expense ? `Update details for “${expense.title}”.` : "Record a store expense."}
    >
      {open && <ExpenseFormBody key={expense?.id ?? "new"} expense={expense} onClose={onClose} />}
    </Modal>
  );
}

function ExpenseFormBody({ expense, onClose }: { expense: Expense | null; onClose: () => void }) {
  const add = useExpenseStore((s) => s.add);
  const update = useExpenseStore((s) => s.update);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: expense
      ? {
          title: expense.title,
          category: expense.category,
          amount: expense.amount,
          date: expense.date,
          paymentMethod: EXPENSE_PAYMENT_METHODS.includes(expense.paymentMethod) ? (expense.paymentMethod as Values["paymentMethod"]) : "Cash",
          note: expense.note ?? "",
        }
      : {
          title: "",
          category: EXPENSE_CATEGORIES[0],
          amount: undefined as unknown as number,
          date: toDateInput(new Date()),
          paymentMethod: "Cash",
          note: "",
        },
  });

  const onSubmit = (v: Values) => {
    const now = new Date().toISOString();
    const payload = {
      title: v.title.trim(),
      category: v.category,
      amount: Math.round(v.amount * 100) / 100,
      date: v.date,
      paymentMethod: v.paymentMethod,
      note: v.note.trim() || undefined,
    };

    if (expense) {
      update(expense.id, { ...payload, updatedAt: now });
      toast.success("Expense updated", payload.title, { position: "top" });
    } else {
      add({ ...payload, id: uid("exp_"), createdAt: now, updatedAt: now });
      toast.success("Expense added", payload.title, { position: "top" });
    }
    onClose();
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      <Field label="Expense title" htmlFor="exp-title" error={errors.title?.message} required>
        <Input id="exp-title" placeholder="e.g. Shop rent, Electricity bill" error={!!errors.title} {...register("title")} />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Category" htmlFor="exp-category" error={errors.category?.message} required>
          <Select
            id="exp-category"
            error={!!errors.category}
            options={EXPENSE_CATEGORIES.map((c) => ({ label: c, value: c }))}
            {...register("category")}
          />
        </Field>
        <Field label="Amount" htmlFor="exp-amount" error={errors.amount?.message} required>
          <Input
            id="exp-amount"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            prefix="₹"
            placeholder="0"
            error={!!errors.amount}
            {...register("amount", {
              setValueAs: (v) => (v === "" || v === null || v === undefined ? NaN : Number(v)),
              onChange: (e) => {
                e.target.value = e.target.value.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1");
              },
            })}
          />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Date" htmlFor="exp-date" error={errors.date?.message} required>
          <Input id="exp-date" type="date" error={!!errors.date} {...register("date")} />
        </Field>
        <Field label="Payment method" htmlFor="exp-payment" error={errors.paymentMethod?.message} required>
          <Select
            id="exp-payment"
            error={!!errors.paymentMethod}
            options={EXPENSE_PAYMENT_METHODS.map((m) => ({ label: m, value: m }))}
            {...register("paymentMethod")}
          />
        </Field>
      </div>

      <Field label="Note (optional)" htmlFor="exp-note" error={errors.note?.message}>
        <Textarea id="exp-note" rows={3} placeholder="Add any reference, bill number or details…" error={!!errors.note} {...register("note")} />
      </Field>

      <div className="flex justify-end gap-2 border-t border-line pt-4">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" loading={isSubmitting} icon={<Save className="h-4 w-4" />}>
          {expense ? "Save changes" : "Add expense"}
        </Button>
      </div>
    </form>
  );
}
