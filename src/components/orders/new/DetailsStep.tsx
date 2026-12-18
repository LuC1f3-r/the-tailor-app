import { Minus, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { ItemDetailsFields } from "@/components/orders/ItemDetailsFields";
import { CostLinesEditor } from "@/components/costs/CostLinesEditor";
import { InternalTag } from "@/components/costs/InternalTag";
import { ProfitValue } from "@/components/costs/ProfitValue";
import type { ItemDetailsValue } from "@/lib/itemDetails";
import { formatCurrency, formatDate } from "@/lib/formatting";
import { itemAmount, itemMakingCost, type DraftItem } from "./draft";
import type { GarmentTemplate, MeasurementWithTemplate } from "@/types";

interface DetailsStepProps {
  items: DraftItem[];
  activeKey: string;
  onActivate: (key: string) => void;
  onUpdate: (key: string, patch: Partial<DraftItem>) => void;
  onUpdateDetails: (key: string, patch: Partial<ItemDetailsValue>) => void;
  onRemove: (key: string) => void;
  onAddOutfit: () => void;
  templates: GarmentTemplate[];
  measurements: MeasurementWithTemplate[];
  orderDate: string;
  deliveryDate: string;
  notes: string;
  onOrderDate: (v: string) => void;
  onDeliveryDate: (v: string) => void;
  onNotes: (v: string) => void;
  itemErrors: Record<string, string>;
}

const fieldLabel = "block text-text-secondary text-xs font-medium mb-1";
const selectClass =
  "h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";

// Step 3: order dates, then one panel per outfit (pills switch between them).
export function DetailsStep(props: DetailsStepProps) {
  const { items, activeKey, onActivate, onUpdate, onUpdateDetails, onRemove, onAddOutfit, templates, measurements } = props;
  const index = Math.max(0, items.findIndex((it) => it.key === activeKey));
  const item = items[index];
  const n = index + 1;
  const template = templates.find((t) => t.id === item?.template_id);

  // This garment's saved measurements first; others stay pickable (e.g. a kurta from a shirt).
  const sortedMeasurements = [...measurements].sort(
    (a, b) => Number(b.template_id === item?.template_id) - Number(a.template_id === item?.template_id) || b.created_at - a.created_at
  );

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="p-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className={fieldLabel}>Order date</label>
            <Input type="date" aria-label="Order date" value={props.orderDate} onChange={(e) => props.onOrderDate(e.target.value)} />
          </div>
          <div>
            <label className={fieldLabel}>Delivery date *</label>
            <Input type="date" aria-label="Delivery date" value={props.deliveryDate} onChange={(e) => props.onDeliveryDate(e.target.value)} />
          </div>
          <div>
            <label className={fieldLabel}>Order notes</label>
            <Input aria-label="Order notes" value={props.notes} onChange={(e) => props.onNotes(e.target.value)} placeholder="Fabric, occasion…" />
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Outfits">
        {items.map((it, i) => {
          const on = it.key === item?.key;
          return (
            <span
              key={it.key}
              className={`inline-flex items-center rounded-full border text-sm ${
                on ? "border-accent bg-accent text-accent-foreground" : "border-border text-text-secondary"
              } ${props.itemErrors[it.key] ? "ring-2 ring-error/60" : ""}`}
            >
              <button
                type="button"
                role="tab"
                aria-selected={on}
                aria-label={`Outfit ${i + 1}: ${it.description || "untitled"}`}
                onClick={() => onActivate(it.key)}
                className="pl-3 pr-1 py-1.5"
              >
                {it.description || templates.find((t) => t.id === it.template_id)?.name || `Outfit ${i + 1}`}
              </button>
              <button
                type="button"
                aria-label={`Remove outfit ${i + 1}`}
                onClick={() => onRemove(it.key)}
                className="pr-2 pl-1 py-1.5 opacity-70 hover:opacity-100"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </span>
          );
        })}
        <Button type="button" variant="ghost" size="sm" onClick={onAddOutfit}>
          <Plus className="w-4 h-4" />
          Add Outfit
        </Button>
      </div>

      {item && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6" data-testid={`outfit-panel-${index}`}>
          <Card className="lg:col-span-2">
            <CardContent className="p-6 space-y-4">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-text-primary font-medium">{template?.name ?? "Outfit"}</h3>
                <span className="text-text-muted text-xs">
                  Outfit {n} of {items.length}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={fieldLabel}>Description *</label>
                  <Input
                    aria-label={`Description for item ${n}`}
                    value={item.description}
                    onChange={(e) => onUpdate(item.key, { description: e.target.value })}
                    placeholder="e.g. Shirt - blue cotton"
                  />
                </div>
                <div>
                  <label className={fieldLabel}>Measurement</label>
                  <select
                    aria-label={`Measurement for item ${n}`}
                    value={item.measurement_id}
                    onChange={(e) => onUpdate(item.key, { measurement_id: e.target.value })}
                    className={selectClass}
                  >
                    <option value="">None</option>
                    {sortedMeasurements.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.template_name}) — {formatDate(m.created_at)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <ItemDetailsFields
                value={item.details}
                onChange={(patch) => onUpdateDetails(item.key, patch)}
                garmentName={template?.name}
                labelPrefix={`Item ${n}`}
              />
            </CardContent>
          </Card>

          <div className="space-y-6">
            <Card>
              <CardContent className="p-6 space-y-4">
                <div>
                  <label className={fieldLabel}>Quantity</label>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label={`Decrease quantity for item ${n}`}
                      disabled={item.qty <= 1}
                      onClick={() => onUpdate(item.key, { qty: Math.max(1, item.qty - 1) })}
                    >
                      <Minus className="w-4 h-4" />
                    </Button>
                    <Input
                      type="number"
                      min={1}
                      aria-label={`Quantity for item ${n}`}
                      value={item.qty}
                      onChange={(e) => onUpdate(item.key, { qty: Math.max(1, Math.floor(Number(e.target.value) || 1)) })}
                      className="w-20 text-center"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label={`Increase quantity for item ${n}`}
                      onClick={() => onUpdate(item.key, { qty: item.qty + 1 })}
                    >
                      <Plus className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
                <div>
                  <label className={fieldLabel}>Stitching price (₹ per piece) *</label>
                  <Input
                    type="number"
                    min={0}
                    aria-label={`Unit price for item ${n}`}
                    value={item.unit_price}
                    onChange={(e) => onUpdate(item.key, { unit_price: Number(e.target.value) })}
                  />
                  {props.itemErrors[item.key] && <p className="text-error text-xs mt-1">{props.itemErrors[item.key]}</p>}
                </div>
                <div className="space-y-1.5 border-t pt-3 text-sm" data-testid={`price-breakup-${index}`}>
                  <p className="text-text-primary font-medium">Price breakup</p>
                  <div className="flex justify-between text-text-secondary">
                    <span>
                      Stitching {item.qty} × {formatCurrency(item.unit_price)}
                    </span>
                    <span>{formatCurrency(item.qty * item.unit_price)}</span>
                  </div>
                  {item.details.charges
                    .filter((c) => c.label.trim() || c.amount)
                    .map((c, i) => (
                      <div key={i} className="flex justify-between text-text-secondary">
                        <span>{c.label.trim() || "Extra charge"}</span>
                        <span>{formatCurrency(c.amount || 0)}</span>
                      </div>
                    ))}
                  <div className="flex justify-between font-semibold text-text-primary border-t pt-1.5">
                    <span>Total</span>
                    <span data-testid={`draft-item-amount-${index}`}>{formatCurrency(itemAmount(item))}</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-text-primary inline-flex items-center gap-2">
                    Making cost <InternalTag />
                  </span>
                  <span className="text-sm text-text-secondary" data-testid={`draft-item-cost-${index}`}>
                    {formatCurrency(itemMakingCost(item))} · Profit{" "}
                    <ProfitValue amount={itemAmount(item)} makingCost={itemMakingCost(item)} />
                  </span>
                </div>
                <CostLinesEditor
                  lines={item.costs}
                  qty={item.qty}
                  labelPrefix={`Item ${n} cost`}
                  onChange={(lines) => onUpdate(item.key, { costs: lines, costsEdited: true })}
                />
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
