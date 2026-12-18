import type { CustomerStats, OrderStatus } from "./types/index.js";

export interface CustomerStatsOrderRow {
  status: OrderStatus;
  is_draft: boolean | number;
  order_date: number;
  total_amount: number;
  amount_paid: number;
  making_cost: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

// One customer's lifetime numbers for the profile. Same rules as the dashboard: drafts and
// cancelled orders don't count. Pending is what's still owed on the rest (never negative).
export function buildCustomerStats(rows: CustomerStatsOrderRow[]): CustomerStats {
  const counted = rows.filter((r) => !r.is_draft && r.status !== "cancelled");
  const revenue = round2(counted.reduce((s, r) => s + r.total_amount, 0));
  const making_cost = round2(counted.reduce((s, r) => s + r.making_cost, 0));
  const pending = round2(counted.reduce((s, r) => s + Math.max(0, r.total_amount - r.amount_paid), 0));
  const profit = round2(revenue - making_cost);
  return {
    orders: counted.length,
    revenue,
    pending,
    making_cost,
    profit,
    margin: revenue > 0 ? Math.round((profit / revenue) * 1000) / 10 : null,
    last_order_date: counted.length ? Math.max(...counted.map((r) => r.order_date)) : null,
  };
}
