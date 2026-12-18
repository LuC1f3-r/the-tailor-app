import { formatCurrency } from "@/lib/formatting";

interface BarListProps {
  rows: Array<{ key: string; label: string; value: number }>;
  // CSS colour for the bars (one series, so one colour).
  color: string;
  emptyText: string;
  ariaLabel: string;
}

// Single-series horizontal bars with the value written beside each one: label and value carry
// the reading, the bar only shows proportion. Plain HTML so it needs no chart library.
export function BarList({ rows, color, emptyText, ariaLabel }: BarListProps) {
  const max = Math.max(0, ...rows.map((r) => r.value));
  if (rows.length === 0 || max === 0) return <p className="text-text-muted text-sm py-6 text-center">{emptyText}</p>;
  return (
    <ul className="space-y-3" aria-label={ariaLabel}>
      {rows.map((r) => (
        <li key={r.key} className="grid grid-cols-[minmax(0,7rem)_1fr_auto] items-center gap-3 text-sm">
          <span className="truncate text-text-secondary">{r.label}</span>
          <span className="h-3 rounded-r bg-surface-tertiary" aria-hidden="true">
            <span
              className="block h-3 rounded-r"
              style={{ width: `${Math.max(2, (r.value / max) * 100)}%`, backgroundColor: color }}
            />
          </span>
          <span className="tabular-nums text-text-primary font-medium">{formatCurrency(r.value)}</span>
        </li>
      ))}
    </ul>
  );
}
