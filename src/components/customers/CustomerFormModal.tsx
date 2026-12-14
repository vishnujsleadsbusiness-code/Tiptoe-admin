"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Mail, Phone, UserRound } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button, Field, Input, Modal, Select } from "@/components/ui";
import { INDIAN_LOCATIONS } from "@/data/constants";
import { phoneRule } from "@/lib/validation";
import { logActivity } from "@/store/actions";
import { useCustomerStore } from "@/store/entities";
import { toast } from "@/store/ui";
import type { Customer } from "@/types";
import { uid } from "@/utils/helpers";

const schema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(60, "Name is too long"),
  email: z.string().trim().min(1, "Email is required").email("Enter a valid email address"),
  phone: phoneRule,
  gender: z.enum(["Male", "Female", "Other"]),
  status: z.enum(["active", "blocked"]),
  line1: z.string().trim().min(3, "Address is required"),
  line2: z.string().trim(),
  city: z.string().trim().min(2, "City is required"),
  state: z.string().trim().min(2, "State is required"),
  pincode: z.string().trim().regex(/^[1-9][0-9]{5}$/, "Enter a valid 6-digit PIN code"),
  country: z.string().trim().min(2, "Country is required"),
});
type Values = z.infer<typeof schema>;

const STATES = Array.from(new Set(INDIAN_LOCATIONS.map((l) => l.state))).sort();

interface Props {
  open: boolean;
  onClose: () => void;
  customer?: Customer | null;
  onSaved?: (c: Customer) => void;
}

export function CustomerFormModal({ open, onClose, customer, onSaved }: Props) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={customer ? "Edit customer" : "Add customer"}
      description={customer ? `Update ${customer.name}'s details` : "Create a new customer account (demo)"}
    >
      {open && <CustomerForm key={customer?.id ?? "new"} customer={customer ?? null} onDone={onClose} onSaved={onSaved} />}
    </Modal>
  );
}

function CustomerForm({ customer, onDone, onSaved }: { customer: Customer | null; onDone: () => void; onSaved?: (c: Customer) => void }) {
  const customers = useCustomerStore((s) => s.items);
  const add = useCustomerStore((s) => s.add);
  const update = useCustomerStore((s) => s.update);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: customer
      ? {
          name: customer.name,
          email: customer.email,
          phone: customer.phone,
          gender: customer.gender,
          status: customer.status,
          line1: customer.address.line1,
          line2: customer.address.line2 ?? "",
          city: customer.address.city,
          state: customer.address.state,
          pincode: customer.address.pincode,
          country: customer.address.country,
        }
      : { name: "", email: "", phone: "", gender: "Male", status: "active", line1: "", line2: "", city: "", state: "", pincode: "", country: "India" },
  });

  const onSubmit = async (v: Values) => {
    const email = v.email.toLowerCase();
    if (customers.some((c) => c.email.toLowerCase() === email && c.id !== customer?.id)) {
      setError("email", { message: "A customer with this email already exists" });
      return;
    }
    await new Promise((r) => setTimeout(r, 400));
    const address = { line1: v.line1, line2: v.line2, city: v.city, state: v.state, pincode: v.pincode, country: v.country };
    if (customer) {
      const patch = { name: v.name, email, phone: v.phone, gender: v.gender, status: v.status, address };
      update(customer.id, patch);
      logActivity("customer", `Customer “${v.name}” was updated`);
      toast.success("Customer updated", v.name);
      onSaved?.({ ...customer, ...patch });
    } else {
      const created: Customer = {
        id: uid("cus_"),
        name: v.name,
        email,
        phone: v.phone,
        gender: v.gender,
        status: v.status,
        address,
        createdAt: new Date().toISOString(),
      };
      add(created);
      logActivity("customer", `New customer “${v.name}” added`);
      toast.success("Customer added", v.name);
      onSaved?.(created);
    }
    onDone();
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" htmlFor="c-name" error={errors.name?.message} required className="sm:col-span-2">
          <Input id="c-name" leftIcon={<UserRound />} placeholder="e.g. Ananya Sharma" error={!!errors.name} {...register("name")} />
        </Field>
        <Field label="Email" htmlFor="c-email" error={errors.email?.message} required>
          <Input id="c-email" type="email" leftIcon={<Mail />} placeholder="name@example.com" error={!!errors.email} {...register("email")} />
        </Field>
        <Field label="Phone" htmlFor="c-phone" error={errors.phone?.message} required>
          <Input id="c-phone" type="tel" leftIcon={<Phone />} placeholder="+91 98765 43210" error={!!errors.phone} {...register("phone")} />
        </Field>
        <Field label="Gender" htmlFor="c-gender" error={errors.gender?.message}>
          <Select id="c-gender" options={["Male", "Female", "Other"].map((g) => ({ label: g, value: g }))} {...register("gender")} />
        </Field>
        <Field label="Account status" htmlFor="c-status" error={errors.status?.message}>
          <Select
            id="c-status"
            options={[
              { label: "Active", value: "active" },
              { label: "Blocked", value: "blocked" },
            ]}
            {...register("status")}
          />
        </Field>
      </div>

      <div>
        <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-subtle">Address</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Address line 1" htmlFor="c-line1" error={errors.line1?.message} required className="sm:col-span-2">
            <Input id="c-line1" placeholder="House no., street" error={!!errors.line1} {...register("line1")} />
          </Field>
          <Field label="Address line 2" htmlFor="c-line2" className="sm:col-span-2">
            <Input id="c-line2" placeholder="Apartment, landmark (optional)" {...register("line2")} />
          </Field>
          <Field label="City" htmlFor="c-city" error={errors.city?.message} required>
            <Input id="c-city" error={!!errors.city} {...register("city")} />
          </Field>
          <Field label="State" htmlFor="c-state" error={errors.state?.message} required>
            <Input id="c-state" list="c-state-list" error={!!errors.state} {...register("state")} />
            <datalist id="c-state-list">
              {STATES.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </Field>
          <Field label="PIN code" htmlFor="c-pin" error={errors.pincode?.message} required>
            <Input id="c-pin" inputMode="numeric" maxLength={6} error={!!errors.pincode} {...register("pincode")} />
          </Field>
          <Field label="Country" htmlFor="c-country" error={errors.country?.message} required>
            <Input id="c-country" error={!!errors.country} {...register("country")} />
          </Field>
        </div>
      </div>

      <div className="flex justify-end gap-2 border-t border-line pt-4">
        <Button variant="ghost" onClick={onDone} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" loading={isSubmitting}>
          {customer ? "Save changes" : "Add customer"}
        </Button>
      </div>
    </form>
  );
}
