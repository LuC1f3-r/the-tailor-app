import { GripVertical, ArrowUp, ArrowDown, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const UNITS = ["inches", "cm", "mm", "none"];

interface MeasurementFieldRowProps {
  index: number;
  label: string;
  unit: string;
  canMoveUp: boolean;
  canMoveDown: boolean;
  error?: string;
  onChange: (patch: { label?: string; unit?: string }) => void;
  onRemove: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
}

export function MeasurementFieldRow({
  index,
  label,
  unit,
  canMoveUp,
  canMoveDown,
  error,
  onChange,
  onRemove,
  onMoveUp,
  onMoveDown,
}: MeasurementFieldRowProps) {
  return (
    <div className="flex items-start gap-2">
      <div className="flex flex-col items-center pt-2 text-text-muted">
        <GripVertical className="w-4 h-4" aria-hidden="true" />
        <div className="flex flex-col gap-0.5 mt-1">
          <button
            type="button"
            onClick={onMoveUp}
            disabled={!canMoveUp}
            aria-label={`Move field ${index + 1} up`}
            className="text-text-muted hover:text-text-primary disabled:opacity-30 disabled:pointer-events-none"
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onMoveDown}
            disabled={!canMoveDown}
            aria-label={`Move field ${index + 1} down`}
            className="text-text-muted hover:text-text-primary disabled:opacity-30 disabled:pointer-events-none"
          >
            <ArrowDown className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex-1 min-w-0">
        <Input
          value={label}
          onChange={(e) => onChange({ label: e.target.value })}
          placeholder={`Field ${index + 1} label (e.g. Chest)`}
          aria-label={`Field ${index + 1} label`}
          className={cn(error && "border-error focus-visible:ring-error")}
        />
        {error && <p className="text-error text-xs mt-1">{error}</p>}
      </div>

      <select
        value={unit}
        onChange={(e) => onChange({ unit: e.target.value })}
        aria-label={`Field ${index + 1} unit`}
        className="h-10 w-28 shrink-0 rounded-md border border-border bg-surface px-3 text-sm text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
      >
        {UNITS.map((u) => (
          <option key={u} value={u}>
            {u}
          </option>
        ))}
      </select>

      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={onRemove}
        aria-label={`Remove field ${index + 1}`}
      >
        <Trash2 className="w-4 h-4 text-error" />
      </Button>
    </div>
  );
}
