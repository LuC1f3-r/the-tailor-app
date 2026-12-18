import { useMemo, useState } from "react";
import { Check, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { useCreateCustomer } from "@/hooks/useCustomers";
import { initials } from "@/lib/customer";
import type { Customer } from "@/types";

interface CustomerStepProps {
  customers: Customer[];
  selectedId: string;
  onSelect: (id: string) => void;
}

// Step 1: pick a customer from a searchable card grid, or add one inline.
export function CustomerStep({ customers, selectedId, onSelect }: CustomerStepProps) {
  const createCustomer = useCreateCustomer();
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const s = search.trim().toLowerCase();
    if (!s) return customers;
    const digits = s.replace(/\D/g, "");
    return customers.filter(
      (c) => c.name.toLowerCase().includes(s) || (digits.length > 0 && c.phone.replace(/\D/g, "").includes(digits))
    );
  }, [customers, search]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError("Name is required");
    if (phone.replace(/\D/g, "").length < 10) return setError("Enter a 10-digit phone number");
    setError(null);
    try {
      const created = await createCustomer.mutateAsync({ name: name.trim(), phone: phone.trim() });
      onSelect(created.id);
      setAdding(false);
      setName("");
      setPhone("");
      setSearch("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add customer");
    }
  };

  return (
    <Card>
      <CardContent className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-text-primary font-medium">Select or add a customer</h3>
          <Button type="button" variant="outline" size="sm" onClick={() => setAdding((v) => !v)}>
            <UserPlus className="w-4 h-4" />
            Add Customer
          </Button>
        </div>

        {adding && (
          <form
            onSubmit={handleAdd}
            className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-3 items-start rounded-lg border border-border p-4"
            aria-label="Add customer"
          >
            <Input aria-label="New customer name" placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} />
            <Input aria-label="New customer phone" placeholder="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
            <Button type="submit" disabled={createCustomer.isPending}>
              {createCustomer.isPending ? "Adding..." : "Save Customer"}
            </Button>
            {error && <p className="text-error text-sm sm:col-span-3">{error}</p>}
          </form>
        )}

        <Input
          placeholder="Search by name or phone…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search customers"
          className="max-w-md"
        />

        {filtered.length === 0 ? (
          <p className="text-text-muted text-sm py-6 text-center">No customers match. Add them with "Add Customer".</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3" role="radiogroup" aria-label="Customers">
            {filtered.map((c) => {
              const selected = c.id === selectedId;
              return (
                <button
                  key={c.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={`Select customer ${c.name}`}
                  onClick={() => onSelect(c.id)}
                  className={`flex items-center gap-3 rounded-lg border p-3 text-left transition-colors ${
                    selected ? "border-accent bg-accent-muted" : "border-border hover:border-accent"
                  }`}
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-secondary text-sm font-semibold text-text-primary">
                    {initials(c.name)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-text-primary">{c.name}</span>
                    <span className="block text-sm text-text-secondary">{c.phone}</span>
                  </span>
                  {selected && <Check className="w-4 h-4 text-accent shrink-0" />}
                </button>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
