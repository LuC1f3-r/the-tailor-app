import { useEffect, useState } from "react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCreateCustomer, useUpdateCustomer } from "@/hooks/useCustomers";
import { GENDER_LABEL, dobFromInput, dobToInput } from "@/lib/customer";
import { GENDERS } from "@shared/types";
import type { Customer, CustomerCreateInput, Gender } from "@/types";

interface CustomerFormDialogProps {
  open: boolean;
  // Edit this customer; omit to add a new one.
  customer?: Customer | null;
  onClose: () => void;
  onSaved?: (customer: Customer) => void;
}

interface FormState {
  name: string;
  phone: string;
  email: string;
  dob: string;
  gender: Gender | "";
  address: string;
  city: string;
  state: string;
  postal_code: string;
  notes: string;
}

const EMPTY: FormState = { name: "", phone: "", email: "", dob: "", gender: "", address: "", city: "", state: "", postal_code: "", notes: "" };

function fromCustomer(c: Customer): FormState {
  return {
    name: c.name,
    phone: c.phone,
    email: c.email ?? "",
    dob: dobToInput(c.dob),
    gender: c.gender ?? "",
    address: c.address ?? "",
    city: c.city ?? "",
    state: c.state ?? "",
    postal_code: c.postal_code ?? "",
    notes: c.notes ?? "",
  };
}

const labelClass = "block text-text-secondary text-sm font-medium mb-1.5";
const errorInput = "border-error focus-visible:ring-error";

// Darzee's Add / Edit Customer form: personal details on the left, address on the right.
export function CustomerFormDialog({ open, customer, onClose, onSaved }: CustomerFormDialogProps) {
  const isEdit = !!customer;
  const createCustomer = useCreateCustomer();
  const updateCustomer = useUpdateCustomer();
  const [form, setForm] = useState<FormState>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState | "form", string>>>({});

  useEffect(() => {
    if (!open) return;
    setForm(customer ? fromCustomer(customer) : EMPTY);
    setErrors({});
  }, [open, customer]);

  if (!open) return null;

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const pending = createCustomer.isPending || updateCustomer.isPending;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const next: typeof errors = {};
    if (!form.name.trim()) next.name = "Name is required";
    if (form.phone.replace(/\D/g, "").length < 10) next.phone = "Enter a 10-digit phone number";
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) next.email = "Invalid email";
    if (form.dob && form.dob > format(new Date(), "yyyy-MM-dd")) next.dob = "Date of birth can't be in the future";
    if (Object.keys(next).length) {
      setErrors(next);
      return;
    }

    // Editing sends every field so a cleared box clears the saved value.
    const input: CustomerCreateInput = {
      name: form.name.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      dob: dobFromInput(form.dob),
      gender: form.gender || null,
      address: form.address.trim(),
      city: form.city.trim(),
      state: form.state.trim(),
      postal_code: form.postal_code.trim(),
      notes: form.notes.trim(),
    };
    try {
      const saved = customer
        ? await updateCustomer.mutateAsync({ id: customer.id, input })
        : await createCustomer.mutateAsync(input);
      onSaved?.(saved);
      onClose();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not save customer";
      setErrors(/phone/i.test(message) ? { phone: message } : { form: message });
    }
  };

  const title = isEdit ? "Edit Customer" : "Add Customer";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-overlay/50">
      <div role="dialog" aria-modal="true" aria-label={title} className="bg-surface rounded-2xl p-6 w-full max-w-3xl mx-4 max-h-[90vh] overflow-auto">
        <h2 className="text-text-primary font-semibold text-lg mb-4">{title}</h2>
        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
            <div className="space-y-4">
              <div>
                <label htmlFor="cust-name" className={labelClass}>Full name *</label>
                <Input id="cust-name" value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Customer name"
                  className={errors.name ? errorInput : ""} aria-invalid={!!errors.name} />
                {errors.name && <p className="text-error text-xs mt-1">{errors.name}</p>}
              </div>
              <div>
                <label htmlFor="cust-phone" className={labelClass}>Phone *</label>
                <Input id="cust-phone" type="tel" inputMode="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)}
                  placeholder="10-digit mobile number" className={errors.phone ? errorInput : ""} aria-invalid={!!errors.phone} />
                {errors.phone && <p className="text-error text-xs mt-1">{errors.phone}</p>}
              </div>
              <div>
                <label htmlFor="cust-email" className={labelClass}>Email</label>
                <Input id="cust-email" type="email" value={form.email} onChange={(e) => set("email", e.target.value)}
                  placeholder="email@example.com" className={errors.email ? errorInput : ""} aria-invalid={!!errors.email} />
                {errors.email && <p className="text-error text-xs mt-1">{errors.email}</p>}
              </div>
              <div>
                <label htmlFor="cust-dob" className={labelClass}>Date of birth</label>
                <Input id="cust-dob" type="date" value={form.dob} max={format(new Date(), "yyyy-MM-dd")}
                  onChange={(e) => set("dob", e.target.value)} className={errors.dob ? errorInput : ""} aria-invalid={!!errors.dob} />
                {errors.dob && <p className="text-error text-xs mt-1">{errors.dob}</p>}
              </div>
              <fieldset>
                <legend className={labelClass}>Gender</legend>
                <div className="flex flex-wrap gap-4 text-sm text-text-primary">
                  {GENDERS.map((g) => (
                    <label key={g} className="inline-flex items-center gap-2 cursor-pointer">
                      <input type="radio" name="gender" value={g} checked={form.gender === g} onChange={() => set("gender", g)}
                        className="h-4 w-4 accent-[var(--color-accent)]" />
                      {GENDER_LABEL[g]}
                    </label>
                  ))}
                  {form.gender && (
                    <button type="button" className="text-text-muted hover:text-text-primary text-xs" onClick={() => set("gender", "")}>
                      Clear
                    </button>
                  )}
                </div>
              </fieldset>
            </div>

            <div className="space-y-4">
              <div>
                <label htmlFor="cust-address" className={labelClass}>House number / landmark</label>
                <Input id="cust-address" value={form.address} onChange={(e) => set("address", e.target.value)} placeholder="e.g. 12, near Ganesh temple" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="cust-city" className={labelClass}>City</label>
                  <Input id="cust-city" value={form.city} onChange={(e) => set("city", e.target.value)} />
                </div>
                <div>
                  <label htmlFor="cust-state" className={labelClass}>State</label>
                  <Input id="cust-state" value={form.state} onChange={(e) => set("state", e.target.value)} />
                </div>
              </div>
              <div>
                <label htmlFor="cust-postal" className={labelClass}>Postal code</label>
                <Input id="cust-postal" inputMode="numeric" value={form.postal_code} onChange={(e) => set("postal_code", e.target.value)} className="max-w-[12rem]" />
              </div>
              <div>
                <label htmlFor="cust-notes" className={labelClass}>Notes</label>
                <textarea id="cust-notes" value={form.notes} onChange={(e) => set("notes", e.target.value)} rows={3}
                  placeholder="Fabric preferences, fitting notes…"
                  className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent" />
              </div>
            </div>
          </div>

          {errors.form && <p className="text-error text-sm" role="alert">{errors.form}</p>}
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={onClose} disabled={pending}>Cancel</Button>
            <Button type="submit" disabled={pending}>{pending ? "Saving..." : isEdit ? "Save Changes" : "Add Customer"}</Button>
          </div>
        </form>
      </div>
    </div>
  );
}
