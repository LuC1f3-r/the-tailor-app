import { formatCurrency } from "@/lib/formatting";

interface SplitMeterProps {
  parts: Array<{ key: string; label: string; value: number; color: string }>;
  emptyText: string;
}

// A two-or-three-way split as one 100% bar (a pie of two slices reads worse). Each part is
// named with its amount and share underneath, so colour is never the only key.
export function SplitMeter({ parts, emptyText }: SplitMeterProps) {
  const total = parts.reduce((s, p) => s + p.value, 0);
  if (total <= 0) return <p className="text-text-muted text-sm py-6 text-center">{emptyText}</p>;
  const shown = parts.filter((p) => p.value > 0);
  return (
    <div className="space-y-4">
      <div className="flex h-4 w-full gap-0.5 overflow-hidden rounded" role="img"
        aria-label={shown.map((p) => `${p.label} ${Math.round((p.value / total) * 100)}%`).join(", ")}>
        {shown.map((p) => (
          <span key={p.key} style={{ width: `${(p.value / total) * 100}%`, backgroundColor: p.color }} />
        ))}
      </div>
      <ul className="space-y-2 text-sm">
        {parts.map((p) => (
          <li key={p.key} className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 text-text-secondary">
              <span className="h-0.5 w-3 rounded" style={{ backgroundColor: p.color }} aria-hidden="true" />
              {p.label}
            </span>
            <span className="tabular-nums">
              <span className="font-medium text-text-primary">{formatCurrency(p.value)}</span>
              <span className="text-text-muted"> · {Math.round((p.value / total) * 100)}%</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
