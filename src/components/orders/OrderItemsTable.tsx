import { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, Ruler, Flag, Scissors } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ITEM_STATUSES } from "@shared/types";
import { ItemStatusBadge, ITEM_STATUS_META } from "./OrderStatusBadge";
import { useTemplates } from "@/hooks/useTemplates";
import { useMeasurementsByCustomer } from "@/hooks/useMeasurements";
import {
  useCreateOrderItem,
  useDeleteOrderItem,
  useUpdateOrderItem,
  useUpdateOrderItemStatus,
} from "@/hooks/useOrders";
import { useCostDefaults } from "@/hooks/useCostDefaults";
import { CostLinesEditor } from "@/components/costs/CostLinesEditor";
import { InternalTag } from "@/components/costs/InternalTag";
import { ProfitValue } from "@/components/costs/ProfitValue";
import { cleanCostLines, defaultLinesFor, perPieceCost } from "@/lib/costs";
import { formatCurrency, formatDate } from "@/lib/formatting";
import { ItemDetailsFields } from "./ItemDetailsFields";
import {
  chargesTotal,
  emptyItemDetails,
  itemDetailsFromItem,
  itemDetailsPayload,
  type ItemDetailsValue,
} from "@/lib/itemDetails";
import { describeStitchOptions } from "@shared/data/stitchOptions";
import type { CostLine, ItemStatus, OrderItem, OrderWithDetails } from "@/types";

type OrderItemRow = OrderWithDetails["items"][number];

interface ItemDraft {
  template_id: string;
  measurement_id: string;
  description: string;
  qty: number;
  unit_price: number;
  // Per-piece making cost lines; follow the garment's defaults until edited by hand.
  costs: CostLine[];
  costsEdited: boolean;
  details: ItemDetailsValue;
}

const emptyDraft = (): ItemDraft => ({
  template_id: "",
  measurement_id: "",
  description: "",
  qty: 1,
  unit_price: 0,
  costs: [],
  costsEdited: false,
  details: emptyItemDetails(),
});

interface OrderItemsTableProps {
  orderId: string;
  customerId: string;
  // Items without their own delivery date follow this one.
  orderDeliveryDate: number;
  items: OrderItemRow[];
}

export function OrderItemsTable({ orderId, customerId, orderDeliveryDate, items }: OrderItemsTableProps) {
  const { data: templates } = useTemplates();
  const { data: measurements } = useMeasurementsByCustomer(customerId);
  const { data: costDefaults } = useCostDefaults();
  const createItem = useCreateOrderItem();
  const updateItem = useUpdateOrderItem();
  const updateStatus = useUpdateOrderItemStatus();
  const deleteItem = useDeleteOrderItem();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<OrderItemRow | null>(null);
  const [draft, setDraft] = useState<ItemDraft>(emptyDraft);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!dialogOpen) return;
    if (editing) {
      setDraft({
        template_id: editing.template_id,
        measurement_id: editing.measurement_id ?? "",
        description: editing.description,
        qty: editing.qty,
        unit_price: editing.unit_price,
        costs: editing.costs.map(({ category, label, amount }) => ({ category, label, amount })),
        costsEdited: true,
        details: itemDetailsFromItem(editing),
      });
    } else {
      setDraft(emptyDraft());
    }
    setError(null);
  }, [dialogOpen, editing]);

  const openCreate = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  const openEdit = (item: OrderItemRow) => {
    setEditing(item);
    setDialogOpen(true);
  };

  const handleTemplateChange = (templateId: string) => {
    const template = templates?.find((t) => t.id === templateId);
    setDraft((d) => ({
      ...d,
      template_id: templateId,
      description: d.description.trim() ? d.description : (template?.name ?? ""),
      costs: d.costsEdited ? d.costs : defaultLinesFor(costDefaults, templateId),
      details: { ...d.details, stitch_options: {} },
    }));
  };

  const pending = createItem.isPending || updateItem.isPending;
  const draftAmount = (draft.qty || 0) * (draft.unit_price || 0) + chargesTotal(draft.details.charges);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.template_id) {
      setError("Select a garment template");
      return;
    }
    if (!draft.description.trim()) {
      setError("Description is required");
      return;
    }
    if (draft.qty < 1) {
      setError("Quantity must be at least 1");
      return;
    }
    setError(null);
    const measurement_id = draft.measurement_id ? draft.measurement_id : null;
    try {
      if (editing) {
        await updateItem.mutateAsync({
          id: editing.id,
          input: {
            description: draft.description.trim(),
            qty: draft.qty,
            unit_price: draft.unit_price,
            measurement_id,
            costs: cleanCostLines(draft.costs),
            ...itemDetailsPayload(draft.details),
          },
        });
      } else {
        await createItem.mutateAsync({
          order_id: orderId,
          template_id: draft.template_id,
          measurement_id: measurement_id ?? undefined,
          description: draft.description.trim(),
          qty: draft.qty,
          unit_price: draft.unit_price,
          costs: cleanCostLines(draft.costs),
          ...itemDetailsPayload(draft.details),
        });
      }
      setDialogOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    }
  };

  const handleDelete = async (item: OrderItem) => {
    if (!window.confirm(`Remove "${item.description}" from this order?`)) return;
    await deleteItem.mutateAsync(item.id);
  };

  const handleStatusChange = (item: OrderItem, status: ItemStatus) => {
    updateStatus.mutate({ id: item.id, status });
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-text-primary font-medium">
          Items <span className="text-text-muted font-normal">({items.length})</span>
        </h3>
        <Button type="button" variant="outline" size="sm" onClick={openCreate}>
          <Plus className="w-4 h-4" />
          Add Item
        </Button>
      </div>

      {items.length === 0 ? (
        <p className="text-text-muted text-sm">No items yet. Add the first garment.</p>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div
              key={item.id}
              data-testid={`order-item-${item.id}`}
              className="flex flex-wrap items-center justify-between gap-3 p-4 bg-surface-secondary rounded-lg"
            >
              <div className="min-w-0 space-y-0.5">
                <p className="font-medium text-text-primary inline-flex flex-wrap items-center gap-2">
                  {item.description}
                  {item.is_priority && (
                    <Badge variant="destructive" className="inline-flex items-center gap-1">
                      <Flag className="w-3 h-3" />
                      Priority
                    </Badge>
                  )}
                  {item.work_type === "alteration" && (
                    <Badge variant="outline" className="inline-flex items-center gap-1">
                      <Scissors className="w-3 h-3" />
                      Alteration
                    </Badge>
                  )}
                </p>
                <p className="text-text-secondary text-sm">
                  {item.template?.name} • Qty {item.qty} × {formatCurrency(item.unit_price)}
                  {item.charges.length > 0 && <> + {formatCurrency(chargesTotal(item.charges))} charges</>} ={" "}
                  <span className="font-medium">{formatCurrency(item.amount)}</span>
                </p>
                {item.charges.length > 0 && (
                  <p className="text-text-muted text-xs" data-testid={`order-item-charges-${item.id}`}>
                    {item.charges.map((c) => `${c.label} ${formatCurrency(c.amount)}`).join(" · ")}
                  </p>
                )}
                <p className="text-text-secondary text-xs" data-testid={`order-item-dates-${item.id}`}>
                  {item.trial_date !== null && <>Trial {formatDate(item.trial_date)} · </>}
                  Delivery {formatDate(item.delivery_date ?? orderDeliveryDate)}
                </p>
                {Object.keys(item.stitch_options).length > 0 && (
                  <p className="text-text-secondary text-xs" data-testid={`order-item-options-${item.id}`}>
                    {describeStitchOptions(item.template?.name, item.stitch_options).join(" · ")}
                  </p>
                )}
                {item.special_instructions && (
                  <p className="text-text-secondary text-xs italic">“{item.special_instructions}”</p>
                )}
                <p className="text-text-secondary text-sm inline-flex flex-wrap items-center gap-x-2" data-testid={`order-item-cost-${item.id}`}>
                  <span>Making cost {formatCurrency(item.making_cost)}</span>
                  <span>· Profit <ProfitValue amount={item.amount} makingCost={item.making_cost} showMargin /></span>
                  <InternalTag />
                </p>
                {item.measurement && (
                  <Badge variant="outline" className="mt-1 inline-flex items-center gap-1">
                    <Ruler className="w-3 h-3" />
                    Measurement linked
                  </Badge>
                )}
              </div>

              <div className="flex items-center gap-2">
                <select
                  aria-label={`Status for ${item.description}`}
                  value={item.status}
                  onChange={(e) => handleStatusChange(item, e.target.value as ItemStatus)}
                  className="h-9 rounded-md border border-border bg-surface px-2 text-sm text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  {ITEM_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {ITEM_STATUS_META[s].label}
                    </option>
                  ))}
                </select>
                <ItemStatusBadge status={item.status} />
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Edit ${item.description}`}
                  onClick={() => openEdit(item)}
                >
                  <Pencil className="w-4 h-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove ${item.description}`}
                  onClick={() => handleDelete(item)}
                >
                  <Trash2 className="w-4 h-4 text-error" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {dialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-overlay/50">
          <div className="bg-surface rounded-2xl p-6 w-full max-w-2xl mx-4 max-h-[90vh] overflow-auto">
            <h2 className="text-text-primary font-semibold text-lg mb-4">
              {editing ? "Edit Item" : "Add Item"}
            </h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-text-secondary text-sm font-medium mb-1.5">
                  Garment Template *
                </label>
                <select
                  aria-label="Garment template"
                  value={draft.template_id}
                  onChange={(e) => handleTemplateChange(e.target.value)}
                  className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <option value="">Select a template…</option>
                  {templates?.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-text-secondary text-sm font-medium mb-1.5">
                  Link Measurement
                </label>
                <select
                  aria-label="Link measurement"
                  value={draft.measurement_id}
                  onChange={(e) => setDraft((d) => ({ ...d, measurement_id: e.target.value }))}
                  className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <option value="">None</option>
                  {measurements?.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.template_name} — {formatDate(m.created_at)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-text-secondary text-sm font-medium mb-1.5">
                  Description *
                </label>
                <Input
                  aria-label="Item description"
                  value={draft.description}
                  onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
                  placeholder="e.g. Men's Shirt - Cotton"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-text-secondary text-sm font-medium mb-1.5">Qty</label>
                  <Input
                    type="number"
                    min={1}
                    aria-label="Item quantity"
                    value={draft.qty}
                    onChange={(e) => setDraft((d) => ({ ...d, qty: Number(e.target.value) }))}
                  />
                </div>
                <div>
                  <label className="block text-text-secondary text-sm font-medium mb-1.5">
                    Unit Price
                  </label>
                  <Input
                    type="number"
                    min={0}
                    aria-label="Item unit price"
                    value={draft.unit_price}
                    onChange={(e) => setDraft((d) => ({ ...d, unit_price: Number(e.target.value) }))}
                  />
                </div>
              </div>

              <ItemDetailsFields
                value={draft.details}
                onChange={(patch) => setDraft((d) => ({ ...d, details: { ...d.details, ...patch } }))}
                garmentName={templates?.find((t) => t.id === draft.template_id)?.name}
                labelPrefix="Item"
              />

              <div className="flex items-center justify-between text-sm">
                <span className="text-text-secondary">Line total</span>
                <span className="font-medium text-text-primary" data-testid="item-dialog-total">
                  {formatCurrency(draftAmount)}
                </span>
              </div>

              <div className="rounded-md bg-surface-secondary p-3 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-text-primary inline-flex items-center gap-2">
                    Making cost <InternalTag />
                  </span>
                  <span className="text-sm text-text-secondary">
                    Profit{" "}
                    <ProfitValue
                      amount={draftAmount}
                      makingCost={(draft.qty || 0) * perPieceCost(draft.costs)}
                    />
                  </span>
                </div>
                <CostLinesEditor
                  lines={draft.costs}
                  qty={draft.qty}
                  labelPrefix="Item cost"
                  onChange={(lines) => setDraft((d) => ({ ...d, costs: lines, costsEdited: true }))}
                />
              </div>

              {error && <p className="text-error text-sm">{error}</p>}

              <div className="flex justify-end gap-3 pt-4">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setDialogOpen(false)}
                  disabled={pending}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={pending}>
                  {pending ? "Saving..." : editing ? "Save Changes" : "Add Item"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
