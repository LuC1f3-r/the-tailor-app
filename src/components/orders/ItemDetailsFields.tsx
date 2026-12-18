import { Plus, Trash2, Flag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { WORK_TYPES } from "@shared/types";
import { stitchOptionKey, stitchOptionSetsFor } from "@shared/data/stitchOptions";
import { SPECIAL_INSTRUCTIONS_MAX, WORK_TYPE_LABEL, chargesTotal, type ItemDetailsValue } from "@/lib/itemDetails";
import { formatCurrency } from "@/lib/formatting";
import type { ChargeLine } from "@/types";

interface ItemDetailsFieldsProps {
  value: ItemDetailsValue;
  onChange: (patch: Partial<ItemDetailsValue>) => void;
  // Garment name picks the stitch-option sets (none for the shop's own garments).
  garmentName?: string;
  // Prefix for aria-labels / radio names so several editors on one page stay distinct.
  labelPrefix: string;
}

const labelClass = "block text-text-secondary text-xs font-medium mb-1";

// Darzee's per-outfit fields: work type, dates, priority, stitch options, instructions and extra
// charges billed to the customer. Shared by the New Order form and the Edit Item dialog.
export function ItemDetailsFields({ value, onChange, garmentName, labelPrefix }: ItemDetailsFieldsProps) {
  const sets = stitchOptionSetsFor(garmentName);

  const toggleOption = (key: string, choice: string) => {
    const next = { ...value.stitch_options };
    if (next[key] === choice) delete next[key];
    else next[key] = choice;
    onChange({ stitch_options: next });
  };

  const updateCharge = (index: number, patch: Partial<ChargeLine>) =>
    onChange({ charges: value.charges.map((c, i) => (i === index ? { ...c, ...patch } : c)) });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className={labelClass}>Work</span>
          <div className="inline-flex rounded-md border border-border p-0.5" role="radiogroup" aria-label={`${labelPrefix} work type`}>
            {WORK_TYPES.map((w) => (
              <label
                key={w}
                className={`px-3 py-1.5 text-sm rounded cursor-pointer ${
                  value.work_type === w ? "bg-accent text-accent-foreground" : "text-text-secondary"
                }`}
              >
                <input
                  type="radio"
                  className="sr-only"
                  name={`${labelPrefix}-work-type`}
                  value={w}
                  checked={value.work_type === w}
                  onChange={() => onChange({ work_type: w })}
                />
                {WORK_TYPE_LABEL[w]}
              </label>
            ))}
          </div>
        </div>
        <label className="inline-flex items-center gap-2 text-sm text-text-primary cursor-pointer">
          <input
            type="checkbox"
            aria-label={`${labelPrefix} priority`}
            checked={value.is_priority}
            onChange={(e) => onChange({ is_priority: e.target.checked })}
            className="accent-accent w-4 h-4"
          />
          <Flag className="w-4 h-4 text-error" />
          Priority
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className={labelClass}>Trial date</label>
          <Input
            type="date"
            aria-label={`${labelPrefix} trial date`}
            value={value.trial_date}
            onChange={(e) => onChange({ trial_date: e.target.value })}
          />
        </div>
        <div>
          <label className={labelClass}>Delivery date (if not the order's)</label>
          <Input
            type="date"
            aria-label={`${labelPrefix} delivery date`}
            value={value.delivery_date}
            onChange={(e) => onChange({ delivery_date: e.target.value })}
          />
        </div>
      </div>

      {sets.length > 0 && (
        <div className="space-y-3" data-testid={`${labelPrefix}-stitch-options`}>
          <span className="block text-text-primary text-sm font-medium">Stitch options</span>
          {sets.map((set) => (
            <div key={set.id} className="space-y-2">
              {sets.length > 1 && <p className="text-text-muted text-xs font-semibold uppercase tracking-wide">{set.label}</p>}
              {set.groups.map((group) => {
                const key = stitchOptionKey(set.id, group.key);
                return (
                  <div key={key} className="grid grid-cols-1 sm:grid-cols-[110px_1fr] gap-x-3 gap-y-1 items-start">
                    <span className="text-text-secondary text-xs pt-1.5">{group.label}</span>
                    <div className="flex flex-wrap gap-1.5" role="group" aria-label={`${labelPrefix} ${set.label} ${group.label}`}>
                      {group.choices.map((choice) => {
                        const on = value.stitch_options[key] === choice;
                        return (
                          <button
                            key={choice}
                            type="button"
                            aria-pressed={on}
                            onClick={() => toggleOption(key, choice)}
                            className={`rounded-full border px-2.5 py-1 text-xs transition-colors ${
                              on
                                ? "border-accent bg-accent-muted text-text-primary font-medium"
                                : "border-border text-text-secondary hover:border-accent"
                            }`}
                          >
                            {choice}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}

      <div>
        <label className={labelClass}>Special instructions</label>
        <textarea
          aria-label={`${labelPrefix} special instructions`}
          rows={2}
          maxLength={SPECIAL_INSTRUCTIONS_MAX}
          value={value.special_instructions}
          onChange={(e) => onChange({ special_instructions: e.target.value })}
          placeholder="e.g. Slim fit, extra margin in seams"
          className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        />
        <p className="text-text-muted text-xs text-right">
          {value.special_instructions.length}/{SPECIAL_INSTRUCTIONS_MAX}
        </p>
      </div>

      <div className="space-y-2">
        <span className="block text-text-primary text-sm font-medium">
          Extra charges <span className="text-text-muted font-normal">(added to the customer's bill)</span>
        </span>
        {value.charges.map((charge, i) => (
          <div key={i} className="grid grid-cols-[1fr_110px_36px] gap-2 items-center">
            <Input
              aria-label={`${labelPrefix} charge ${i + 1} name`}
              value={charge.label}
              onChange={(e) => updateCharge(i, { label: e.target.value })}
              placeholder="e.g. Lining, piping, urgent"
              className="h-9"
            />
            <Input
              type="number"
              min={0}
              aria-label={`${labelPrefix} charge ${i + 1} amount`}
              value={charge.amount}
              onChange={(e) => updateCharge(i, { amount: Number(e.target.value) })}
              className="h-9"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Remove ${labelPrefix.toLowerCase()} charge ${i + 1}`}
              onClick={() => onChange({ charges: value.charges.filter((_, j) => j !== i) })}
            >
              <Trash2 className="w-4 h-4 text-error" />
            </Button>
          </div>
        ))}
        <div className="flex items-center justify-between">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={`${labelPrefix} add charge`}
            onClick={() => onChange({ charges: [...value.charges, { label: "", amount: 0 }] })}
          >
            <Plus className="w-4 h-4" />
            Add charge
          </Button>
          {value.charges.length > 0 && (
            <span className="text-text-secondary text-sm">{formatCurrency(chargesTotal(value.charges))}</span>
          )}
        </div>
      </div>
    </div>
  );
}
