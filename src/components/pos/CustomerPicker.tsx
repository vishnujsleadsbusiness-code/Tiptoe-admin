"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ChevronDown, Search, UserPlus, UserRound } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Avatar, Button, Field, Input, Modal, Select } from "@/components/ui";
import { useClickOutside } from "@/hooks/useClickOutside";
import { phoneRule } from "@/lib/validation";
import { logActivity } from "@/store/actions";
import { useCustomerStore } from "@/store/entities";
import { toast } from "@/store/ui";
import type { Customer } from "@/types";
import { cn } from "@/utils/cn";
import { uid } from "@/utils/helpers";
import { WALK_IN_ID } from "./posUtils";

interface CustomerPickerProps {
  value: string;
  onChange: (id: string) => void;
}

/** Walk-in by default; search existing customers by name, phone or email; or add one on the spot. */
export function CustomerPicker({ value, onChange }: CustomerPickerProps) {
  const customers = useCustomerStore((s) => s.items);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useClickOutside(ref, () => setOpen(false), open);

  const selected = customers.find((c) => c.id === value);
  const results = useMemo(() => {
    const t = q.trim().toLowerCase();
    const list = customers.filter((c) => c.status === "active");
    return (t ? list.filter((c) => `${c.name} ${c.phone} ${c.email}`.toLowerCase().includes(t)) : list).slice(0, 30);
  }, [customers, q]);

  const choose = (id: string) => {
    onChange(id);
    setOpen(false);
    setQ("");
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="listbox"
        className="flex w-full items-center gap-3 rounded-xl border border-line bg-bg/40 px-3 py-2 text-left transition-colors hover:border-accent/40"
      >
        {selected ? (
          <Avatar name={selected.name} size={30} />
        ) : (
          <span className="flex h-[30px] w-[30px] items-center justify-center rounded-full bg-card-2 text-muted">
            <UserRound className="h-4 w-4" />
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-fg">{selected ? selected.name : "Walk-in customer"}</span>
          <span className="block truncate text-[11px] text-subtle">{selected ? selected.phone : "Tap to attach a customer"}</span>
        </span>
        <ChevronDown className={cn("h-4 w-4 text-subtle transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <div className="absolute inset-x-0 z-40 mt-2 rounded-xl border border-line bg-card p-1.5 shadow-2xl shadow-black/40">
          <Input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, phone or email" leftIcon={<Search />} aria-label="Search customers" />
          <ul role="listbox" className="mt-1.5 max-h-64 overflow-y-auto">
            <li>
              <button type="button" onClick={() => choose(WALK_IN_ID)} className={cn("flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-card-2", value === WALK_IN_ID && "bg-card-2")}>
                <UserRound className="h-4 w-4 text-muted" /> Walk-in customer
              </button>
            </li>
            {results.map((c) => (
              <li key={c.id}>
                <button type="button" onClick={() => choose(c.id)} className={cn("flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left hover:bg-card-2", value === c.id && "bg-card-2")}>
                  <Avatar name={c.name} size={26} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-fg">{c.name}</span>
                    <span className="block truncate text-[11px] text-subtle">{c.phone}</span>
                  </span>
                </button>
              </li>
            ))}
            {!results.length && <li className="px-3 py-3 text-center text-xs text-muted">No customers match “{q}”.</li>}
          </ul>
          <button
            type="button"
            onClick={() => {
              setAdding(true);
              setOpen(false);
            }}
            className="mt-1 flex w-full items-center gap-2 rounded-lg border-t border-line px-2.5 pb-1.5 pt-2.5 text-sm font-medium text-accent hover:bg-card-2"
          >
            <UserPlus className="h-4 w-4" /> Add new customer
          </button>
        </div>
      )}

      <QuickAddCustomer
        open={adding}
        initialName={q}
        onClose={() => setAdding(false)}
        onCreated={(c) => {
          setAdding(false);
          choose(c.id);
        }}
      />
    </div>
  );
}

const schema = z.object({
  name: z.string().trim().min(2, "Enter the customer's name").max(60),
  phone: phoneRule,
  email: z.union([z.literal(""), z.string().trim().email("Enter a valid email")]),
  gender: z.enum(["Male", "Female", "Other"]),
});
type FormValues = z.infer<typeof schema>;

function QuickAddCustomer({ open, initialName, onClose, onCreated }: { open: boolean; initialName: string; onClose: () => void; onCreated: (c: Customer) => void }) {
  return (
    <Modal open={open} onClose={onClose} size="sm" title="Add customer" description="Saved to Customers so future visits are linked.">
      {open && <QuickAddForm initialName={initialName} onCancel={onClose} onCreated={onCreated} />}
    </Modal>
  );
}

function QuickAddForm({ initialName, onCancel, onCreated }: { initialName: string; onCancel: () => void; onCreated: (c: Customer) => void }) {
  const customers = useCustomerStore((s) => s.items);
  const add = useCustomerStore((s) => s.add);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: /\d/.test(initialName) ? "" : initialName, phone: /\d/.test(initialName) ? initialName : "", email: "", gender: "Other" },
  });

  const submit = handleSubmit((v) => {
    const digits = v.phone.replace(/\D/g, "").slice(-10);
    if (customers.some((c) => c.phone.replace(/\D/g, "").endsWith(digits))) {
      setError("phone", { message: "A customer with this phone number already exists" });
      return;
    }
    const customer: Customer = {
      id: uid("cus_"),
      name: v.name,
      email: v.email,
      phone: v.phone,
      gender: v.gender,
      address: { line1: "", city: "", state: "", pincode: "", country: "India" },
      status: "active",
      notes: "Added at the POS",
      createdAt: new Date().toISOString(),
    };
    add(customer);
    logActivity("customer", `New customer “${customer.name}” added at the POS`);
    toast.success("Customer added", customer.name);
    onCreated(customer);
  });

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Field label="Full name" htmlFor="qc-name" required error={errors.name?.message}>
        <Input id="qc-name" autoFocus error={!!errors.name} {...register("name")} />
      </Field>
      <Field label="Phone" htmlFor="qc-phone" required error={errors.phone?.message}>
        <Input id="qc-phone" inputMode="tel" placeholder="+91 98765 43210" error={!!errors.phone} {...register("phone")} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Email" htmlFor="qc-email" error={errors.email?.message} hint="Optional">
          <Input id="qc-email" type="email" error={!!errors.email} {...register("email")} />
        </Field>
        <Field label="Gender" htmlFor="qc-gender">
          <Select id="qc-gender" options={["Male", "Female", "Other"].map((g) => ({ value: g, label: g }))} {...register("gender")} />
        </Field>
      </div>
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit">Save customer</Button>
      </div>
    </form>
  );
}
