import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { COST_CATEGORIES } from "@shared/types";
import { COST_CATEGORY_LABEL, perPieceCost } from "@/lib/costs";
import { formatCurrency } from "@/lib/formatting";
import type { CostCategory, CostLine } from "@/types";

interface CostLinesEditorProps {
  lines: CostLine[];
  onChange: (lines: CostLine[]) => void;
  // When given, shows "per piece × qty = total" under the lines.
  qty?: number;
  // Prefix for aria-labels so several editors on one page stay distinguishable.
  labelPrefix?: string;
}

const selectClass =
  "h-9 w-full rounded-md border border-border bg-surface px-2 text-sm text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";

// Edits making-cost lines. Amounts are per piece.
export function CostLinesEditor({ lines, onChange, qty, labelPrefix = "Cost" }: CostLinesEditorProps) {
  const update = (index: number, patch: Partial<CostLine>) =>
    onChange(lines.map((line, i) => (i === index ? { ...line, ...patch } : line)));
  const remove = (index: number) => onChange(lines.filter((_, i) => i !== index));
  const add = () => onChange([...lines, { category: "labour", label: "", amount: 0 }]);

  const perPiece = perPieceCost(lines);

  return (
    <div className="space-y-2">
      {lines.length > 0 && (
        <div className="grid grid-cols-[110px_1fr_110px_36px] gap-2 text-text-muted text-xs font-medium">
          <span>Type</span>
          <span>Cost</span>
          <span>₹ per piece</span>
          <span />
        </div>
      )}
      {lines.map((line, i) => (
        <div key={i} className="grid grid-cols-[110px_1fr_110px_36px] gap-2 items-center">
          <select
            aria-label={`${labelPrefix} line ${i + 1} type`}
            value={line.category}
            onChange={(e) => update(i, { category: e.target.value as CostCategory })}
            className={selectClass}
          >
            {COST_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {COST_CATEGORY_LABEL[c]}
              </option>
            ))}
          </select>
          <Input
            aria-label={`${labelPrefix} line ${i + 1} name`}
            value={line.label}
            onChange={(e) => update(i, { label: e.target.value })}
            placeholder="e.g. Karigar stitching"
            className="h-9"
          />
          <Input
            type="number"
            min={0}
            aria-label={`${labelPrefix} line ${i + 1} amount`}
            value={line.amount}
            onChange={(e) => update(i, { amount: Number(e.target.value) })}
            className="h-9"
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Remove ${labelPrefix.toLowerCase()} line ${i + 1}`}
            onClick={() => remove(i)}
          >
            <Trash2 className="w-4 h-4 text-error" />
          </Button>
        </div>
      ))}

      <div className="flex items-center justify-between pt-1">
        <Button type="button" variant="ghost" size="sm" onClick={add}>
          <Plus className="w-4 h-4" />
          Add cost
        </Button>
        <span className="text-text-secondary text-sm">
          {formatCurrency(perPiece)} per piece
          {qty !== undefined && qty > 1 && (
            <>
              {" "}× {qty} = <span className="font-medium text-text-primary">{formatCurrency(perPiece * qty)}</span>
            </>
          )}
        </span>
      </div>
    </div>
  );
}
