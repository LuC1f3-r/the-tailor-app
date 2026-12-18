import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { InternalTag } from "@/components/costs/InternalTag";
import { ProfitValue } from "@/components/costs/ProfitValue";
import { chargesTotal, WORK_TYPE_LABEL } from "@/lib/itemDetails";
import { PAYMENT_METHOD_LABEL, PAYMENT_REFERENCE_HINT } from "@/lib/payments";
import { formatCurrency, formatDate } from "@/lib/formatting";
import { PAYMENT_METHODS } from "@shared/types";
import { itemAmount, itemMakingCost, type DraftItem } from "./draft";
import type { Customer, PaymentMethod } from "@/types";

interface SummaryStepProps {
  customer: Customer | null;
  items: DraftItem[];
  deliveryDate: string;
  advanceAmount: number;
  advanceMethod: PaymentMethod;
  advanceRef: string;
  onAdvanceAmount: (v: number) => void;
  onAdvanceMethod: (v: PaymentMethod) => void;
  onAdvanceRef: (v: string) => void;
  advanceError?: string;
}

const th = "text-left px-3 py-2 text-xs font-medium uppercase tracking-wider text-text-secondary border-b border-border";
const td = "px-3 py-2 text-sm text-text-primary";

// Step 4: review outfits and money, take the advance, finish.
export function SummaryStep(props: SummaryStepProps) {
  const { customer, items } = props;
  const total = items.reduce((s, it) => s + itemAmount(it), 0);
  const cost = items.reduce((s, it) => s + itemMakingCost(it), 0);
  const balance = Math.max(total - Math.max(props.advanceAmount, 0), 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <Card className="lg:col-span-2">
        <CardContent className="p-6 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-text-primary font-medium">Order summary</h3>
            {customer && (
              <span className="text-text-secondary text-sm">
                {customer.name} • {customer.phone} • Delivery {props.deliveryDate ? formatDate(new Date(`${props.deliveryDate}T12:00:00`).getTime()) : "—"}
              </span>
            )}
          </div>
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full border-collapse" data-testid="summary-items">
              <thead>
                <tr className="bg-surface-secondary">
                  <th className={th}>Outfit</th>
                  <th className={th}>Stitching</th>
                  <th className={th}>Charges</th>
                  <th className={th}>Amount</th>
                  <th className={th}>Making cost</th>
                  <th className={th}>Profit</th>
                </tr>
              </thead>
              <tbody>
                {items.map((it) => (
                  <tr key={it.key} className="border-b border-border last:border-b-0">
                    <td className={td}>
                      <span className="block">{it.description}</span>
                      <span className="block text-text-muted text-xs">
                        {WORK_TYPE_LABEL[it.details.work_type]}
                        {it.details.is_priority ? " · Priority" : ""}
                      </span>
                    </td>
                    <td className={`${td} text-text-secondary whitespace-nowrap`}>
                      {it.qty} × {formatCurrency(it.unit_price)}
                    </td>
                    <td className={`${td} text-text-secondary`}>{formatCurrency(chargesTotal(it.details.charges))}</td>
                    <td className={`${td} font-medium`}>{formatCurrency(itemAmount(it))}</td>
                    <td className={`${td} text-text-secondary`}>{formatCurrency(itemMakingCost(it))}</td>
                    <td className={td}>
                      <ProfitValue amount={itemAmount(it)} makingCost={itemMakingCost(it)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-6 space-y-4">
          <div className="flex justify-between text-sm">
            <span className="text-text-secondary">Outfits</span>
            <span className="text-text-primary">{items.length}</span>
          </div>
          <div className="flex justify-between text-sm border-t pt-3">
            <span className="text-text-secondary">Total</span>
            <span className="font-semibold text-text-primary" data-testid="summary-total">
              {formatCurrency(total)}
            </span>
          </div>
          <div className="space-y-2 text-sm border-t pt-3" data-testid="new-order-costs">
            <div className="flex justify-between items-center">
              <span className="text-text-secondary inline-flex items-center gap-2">
                Making cost <InternalTag />
              </span>
              <span className="text-text-primary">{formatCurrency(cost)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary">Profit</span>
              <ProfitValue amount={total} makingCost={cost} showMargin />
            </div>
          </div>

          <div className="space-y-2 text-sm border-t pt-3">
            <label className="block text-text-secondary font-medium">Advance received</label>
            <div className="grid grid-cols-2 gap-2">
              <Input
                type="number"
                min={0}
                aria-label="Advance amount"
                value={props.advanceAmount}
                onChange={(e) => props.onAdvanceAmount(Number(e.target.value))}
              />
              <select
                aria-label="Advance payment method"
                value={props.advanceMethod}
                onChange={(e) => props.onAdvanceMethod(e.target.value as PaymentMethod)}
                className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {PAYMENT_METHOD_LABEL[m]}
                  </option>
                ))}
              </select>
            </div>
            {props.advanceAmount > 0 && PAYMENT_REFERENCE_HINT[props.advanceMethod] && (
              <Input
                aria-label="Advance reference"
                value={props.advanceRef}
                onChange={(e) => props.onAdvanceRef(e.target.value)}
                placeholder={PAYMENT_REFERENCE_HINT[props.advanceMethod] ?? ""}
              />
            )}
            {props.advanceError && <p className="text-error text-xs">{props.advanceError}</p>}
            <div className="flex justify-between pt-1">
              <span className="text-text-secondary">Balance due</span>
              <span className="font-semibold text-text-primary" data-testid="new-order-balance">
                {formatCurrency(balance)}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
