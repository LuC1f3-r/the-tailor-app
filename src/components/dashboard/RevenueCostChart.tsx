import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatCompactCurrency, formatCurrency } from "@/lib/formatting";

export interface RevenueCostDatum {
  name: string;
  revenue: number;
  making_cost: number;
}

interface RevenueCostChartProps {
  data: RevenueCostDatum[];
  // "columns": categories along the bottom (weeks). "bars": categories down the side (outfits).
  orientation: "columns" | "bars";
  revenueLabel: string;
  height: number;
  ariaLabel: string;
}

const REVENUE = "var(--color-chart-1)";
const COST = "var(--color-chart-2)";
const AXIS_TICK = { fill: "var(--color-text-secondary)", fontSize: 12 };

// Four clean steps (1 / 2 / 2.5 / 5 × 10ⁿ) covering the largest value, so ticks read ₹0 / ₹5K / ₹10K…
function niceTicks(max: number): number[] {
  if (max <= 0) return [0, 250, 500, 750, 1000];
  const raw = max / 4;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((st) => st >= raw) ?? 10 * pow;
  return [0, 1, 2, 3, 4].map((i) => i * step);
}

// One readout for both series at the hovered category; values lead, series keyed by a short line.
function ChartTooltip({
  active,
  payload,
  label,
  revenueLabel,
}: {
  active?: boolean;
  payload?: Array<{ value?: number; dataKey?: unknown }>;
  label?: string | number;
  revenueLabel: string;
}) {
  if (!active || !payload?.length) return null;
  const revenue = Number(payload.find((p) => p.dataKey === "revenue")?.value ?? 0);
  const cost = Number(payload.find((p) => p.dataKey === "making_cost")?.value ?? 0);
  const rows = [
    { key: "r", color: REVENUE, value: revenue, label: revenueLabel },
    { key: "c", color: COST, value: cost, label: "Making cost" },
  ];
  return (
    <div className="rounded-md border border-border bg-surface px-3 py-2 text-xs shadow-sm">
      <p className="text-text-secondary mb-1">{label}</p>
      {rows.map((r) => (
        <p key={r.key} className="flex items-center gap-2">
          <span className="h-0.5 w-3 rounded" style={{ backgroundColor: r.color }} />
          <span className="font-semibold text-text-primary tabular-nums">{formatCurrency(r.value)}</span>
          <span className="text-text-secondary">{r.label}</span>
        </p>
      ))}
      <p className="mt-1 text-text-secondary">
        Profit <span className="font-semibold text-text-primary tabular-nums">{formatCurrency(revenue - cost)}</span>
      </p>
    </div>
  );
}

// Revenue (or sales) beside making cost, same ₹ axis. Thin bars with a 2px gap between the pair.
export function RevenueCostChart({ data, orientation, revenueLabel, height, ariaLabel }: RevenueCostChartProps) {
  const columns = orientation === "columns";
  const ticks = niceTicks(Math.max(0, ...data.flatMap((d) => [d.revenue, d.making_cost])));
  const valueAxis = { ticks, domain: [0, ticks[ticks.length - 1]] as [number, number], tickFormatter: formatCompactCurrency };
  return (
    <div role="img" aria-label={ariaLabel}>
      <div className="flex items-center gap-4 text-xs text-text-secondary mb-2" aria-hidden="true">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: REVENUE }} />
          {revenueLabel}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: COST }} />
          Making cost
        </span>
      </div>
      <ResponsiveContainer width="100%" height={height}>
        <BarChart
          data={data}
          layout={columns ? "horizontal" : "vertical"}
          barGap={2}
          barCategoryGap="28%"
          margin={{ top: 4, right: 12, bottom: 0, left: 0 }}
        >
          <CartesianGrid stroke="var(--color-chart-grid)" vertical={!columns} horizontal={columns} />
          {columns ? (
            <>
              <XAxis dataKey="name" tick={AXIS_TICK} tickLine={false} axisLine={{ stroke: "var(--color-chart-grid)" }} />
              <YAxis {...valueAxis} tick={AXIS_TICK} tickLine={false} axisLine={false} width={56} />
            </>
          ) : (
            <>
              <XAxis type="number" {...valueAxis} tick={AXIS_TICK} tickLine={false} axisLine={false} />
              <YAxis
                type="category"
                dataKey="name"
                tick={AXIS_TICK}
                tickLine={false}
                axisLine={{ stroke: "var(--color-chart-grid)" }}
                width={150}
              />
            </>
          )}
          <Tooltip
            cursor={{ fill: "var(--color-surface-tertiary)" }}
            content={(props) => <ChartTooltip {...(props as object)} revenueLabel={revenueLabel} />}
          />
          <Bar dataKey="revenue" name={revenueLabel} fill={REVENUE} maxBarSize={24} radius={columns ? [4, 4, 0, 0] : [0, 4, 4, 0]} isAnimationActive={false} />
          <Bar dataKey="making_cost" name="Making cost" fill={COST} maxBarSize={24} radius={columns ? [4, 4, 0, 0] : [0, 4, 4, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
