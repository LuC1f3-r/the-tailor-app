import { useEffect, useState } from "react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PAYMENT_METHODS } from "@shared/types";
import { useCreatePayment } from "@/hooks/useOrders";
import { PAYMENT_METHOD_LABEL, PAYMENT_REFERENCE_HINT } from "@/lib/payments";
import { formatCurrency } from "@/lib/formatting";
import type { PaymentMethod } from "@/types";

interface ReceivePaymentDialogProps {
  open: boolean;
  orderId: string;
  due: number;
  onClose: () => void;
}

function today(): string {
  return format(new Date(), "yyyy-MM-dd");
}

// Records money received against an order. Prefilled with the amount still due; paying more
// than that is allowed (warned) since shops sometimes take extra for later alterations.
export function ReceivePaymentDialog({ open, orderId, due, onClose }: ReceivePaymentDialogProps) {
  const createPayment = useCreatePayment();

  const [amount, setAmount] = useState(0);
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [reference, setReference] = useState("");
  const [paidOn, setPaidOn] = useState(today());
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setAmount(Math.max(due, 0));
    setMethod("cash");
    setReference("");
    setPaidOn(today());
    setNote("");
    setError(null);
  }, [open, due]);

  if (!open) return null;

  const referenceHint = PAYMENT_REFERENCE_HINT[method];
  const overpaying = amount > due && due >= 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!(amount > 0)) {
      setError("Enter an amount greater than 0");
      return;
    }
    // Keep the time of day for today's payments so same-day entries sort in the order taken.
    const paidAt = paidOn === today() ? Date.now() : new Date(`${paidOn}T12:00:00`).getTime();
    try {
      await createPayment.mutateAsync({
        order_id: orderId,
        amount,
        method,
        upi_ref: referenceHint && reference.trim() ? reference.trim() : undefined,
        paid_at: paidAt,
        note: note.trim() || undefined,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not record payment");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-overlay/50">
      <div className="bg-surface rounded-2xl p-6 w-full max-w-md mx-4 max-h-[90vh] overflow-auto" role="dialog" aria-label="Receive payment">
        <h2 className="text-text-primary font-semibold text-lg mb-1">Receive Payment</h2>
        <p className="text-text-secondary text-sm mb-4">
          Due now: <span className="font-medium text-text-primary">{formatCurrency(Math.max(due, 0))}</span>
        </p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-text-secondary text-sm font-medium mb-1.5">Amount *</label>
            <Input
              type="number"
              min={0}
              aria-label="Payment amount"
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value))}
            />
            {overpaying && (
              <p className="text-warning text-xs mt-1">
                This is {formatCurrency(amount - due)} more than the amount due.
              </p>
            )}
          </div>

          <div>
            <span className="block text-text-secondary text-sm font-medium mb-1.5">Paid by</span>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Payment method">
              {PAYMENT_METHODS.map((m) => (
                <label
                  key={m}
                  className={`flex items-center gap-2 rounded-md border px-3 py-2 text-sm cursor-pointer ${
                    method === m ? "border-accent bg-accent-muted text-text-primary" : "border-border text-text-secondary"
                  }`}
                >
                  <input
                    type="radio"
                    name="payment-method"
                    value={m}
                    checked={method === m}
                    onChange={() => setMethod(m)}
                    className="accent-accent"
                  />
                  {PAYMENT_METHOD_LABEL[m]}
                </label>
              ))}
            </div>
          </div>

          {referenceHint && (
            <div>
              <label className="block text-text-secondary text-sm font-medium mb-1.5">Reference</label>
              <Input
                aria-label="Payment reference"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder={referenceHint}
              />
            </div>
          )}

          <div>
            <label className="block text-text-secondary text-sm font-medium mb-1.5">Date</label>
            <Input type="date" aria-label="Payment date" value={paidOn} max={today()} onChange={(e) => setPaidOn(e.target.value)} />
          </div>

          <div>
            <label className="block text-text-secondary text-sm font-medium mb-1.5">Note</label>
            <Input
              aria-label="Payment note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Balance at delivery"
            />
          </div>

          {error && <p className="text-error text-sm">{error}</p>}

          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={onClose} disabled={createPayment.isPending}>
              Cancel
            </Button>
            <Button type="submit" disabled={createPayment.isPending}>
              {createPayment.isPending ? "Saving..." : "Save Payment"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
