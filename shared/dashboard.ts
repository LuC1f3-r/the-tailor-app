// Monthly dashboard numbers. A pure function over plain rows, shared by the SQLite backend and the
// browser mock so both always agree. Making cost and profit are internal (never customer-facing).
//
// Rules:
//   * A month is local-time [1st 00:00, next 1st 00:00), passed in as "YYYY-MM".
//   * Sales, making cost, profit, orders received, splits by outfit / work type / cost category and
//     top customers use orders BOOKED in the month (order_date), excluding drafts and cancelled.
//   * Amount received = payments TAKEN in the month (paid_at), on any non-deleted order.
//   * Orders closed = orders whose delivered_at falls in the month (drafts never deliver).
//   * Weeks: days 1–7, 8–14, 15–21, 22–28, 29–end.

import type { CostCategory, ItemStatus, OrderStatus, PaymentMethod, WorkType } from "./types/index.js";

export interface DashboardOrderRow {
  id: string;
  customer_id: string;
  order_date: number;
  total_amount: number;
  making_cost: number;
  status: OrderStatus;
  is_draft: boolean;
  delivered_at: number | null;
}

export interface DashboardItemRow {
  order_id: string;
  template_name: string;
  work_type: WorkType;
  status: ItemStatus;
  qty: number;
  amount: number;
  making_cost: number;
}

// One making-cost line already multiplied out (per-piece amount × item qty).
export interface DashboardCostRow {
  order_id: string;
  category: CostCategory;
  total: number;
}

export interface DashboardPaymentRow {
  amount: number;
  method: PaymentMethod;
  paid_at: number;
}

export interface DashboardCustomerRow {
  id: string;
  name: string;
  phone: string;
  created_at: number;
}

export interface DashboardInput {
  month: string;
  orders: DashboardOrderRow[];
  items: DashboardItemRow[];
  costs: DashboardCostRow[];
  payments: DashboardPaymentRow[];
  customers: DashboardCustomerRow[];
}

export interface OutfitRow {
  outfit: string;
  pieces: number;
  revenue: number;
  making_cost: number;
  profit: number;
  margin: number | null;
  avg_price: number;
  avg_cost: number;
}

export interface DashboardSummary {
  month: string;
  kpis: {
    amount_received: number;
    total_sales: number;
    making_cost: number;
    profit: number;
    margin: number | null;
    orders_received: number;
    orders_closed: number;
    new_customers: number;
    total_customers: number;
  };
  weekly: Array<{ week: string; sales: number; making_cost: number }>;
  work_split: Array<{ work_type: WorkType; amount: number }>;
  payment_split: Array<{ method: PaymentMethod; amount: number }>;
  outfits: OutfitRow[];
  cost_by_category: Array<{ category: CostCategory; amount: number }>;
  top_customers: Array<{ id: string; name: string; phone: string; sales: number; profit: number; orders: number }>;
}

export function monthRange(month: string): { start: number; end: number } {
  const [y, m] = month.split("-").map(Number);
  return { start: new Date(y, m - 1, 1).getTime(), end: new Date(y, m, 1).getTime() };
}

export function currentMonth(now: number = Date.now()): string {
  const d = new Date(now);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

function marginOf(revenue: number, cost: number): number | null {
  return revenue > 0 ? Math.round(((revenue - cost) / revenue) * 1000) / 10 : null;
}

export function buildDashboardSummary(input: DashboardInput): DashboardSummary {
  const { start, end } = monthRange(input.month);
  const inMonth = (t: number | null) => t !== null && t >= start && t < end;

  const booked = input.orders.filter((o) => !o.is_draft && o.status !== "cancelled" && inMonth(o.order_date));
  const bookedIds = new Set(booked.map((o) => o.id));
  const items = input.items.filter((i) => bookedIds.has(i.order_id));
  const costs = input.costs.filter((c) => bookedIds.has(c.order_id));

  const totalSales = booked.reduce((s, o) => s + o.total_amount, 0);
  const makingCost = booked.reduce((s, o) => s + o.making_cost, 0);
  const payments = input.payments.filter((p) => inMonth(p.paid_at));

  // Weeks of 7 days from the 1st; the 5th "week" holds the 29th onwards.
  const weekly = [1, 2, 3, 4, 5].map((w) => ({ week: `Week ${w}`, sales: 0, making_cost: 0 }));
  for (const o of booked) {
    const w = Math.min(4, Math.floor((new Date(o.order_date).getDate() - 1) / 7));
    weekly[w].sales += o.total_amount;
    weekly[w].making_cost += o.making_cost;
  }

  const byWork = new Map<WorkType, number>([["stitching", 0], ["alteration", 0]]);
  for (const i of items) byWork.set(i.work_type, (byWork.get(i.work_type) ?? 0) + i.amount);

  const byMethod = new Map<PaymentMethod, number>();
  for (const p of payments) byMethod.set(p.method, (byMethod.get(p.method) ?? 0) + p.amount);

  const byOutfit = new Map<string, { pieces: number; revenue: number; making_cost: number }>();
  for (const i of items) {
    const row = byOutfit.get(i.template_name) ?? { pieces: 0, revenue: 0, making_cost: 0 };
    row.pieces += i.qty;
    row.revenue += i.amount;
    row.making_cost += i.making_cost;
    byOutfit.set(i.template_name, row);
  }

  const byCategory = new Map<CostCategory, number>();
  for (const c of costs) byCategory.set(c.category, (byCategory.get(c.category) ?? 0) + c.total);

  const customerById = new Map(input.customers.map((c) => [c.id, c]));
  const byCustomer = new Map<string, { sales: number; cost: number; orders: number }>();
  for (const o of booked) {
    const row = byCustomer.get(o.customer_id) ?? { sales: 0, cost: 0, orders: 0 };
    row.sales += o.total_amount;
    row.cost += o.making_cost;
    row.orders += 1;
    byCustomer.set(o.customer_id, row);
  }

  return {
    month: input.month,
    kpis: {
      amount_received: round2(payments.reduce((s, p) => s + p.amount, 0)),
      total_sales: round2(totalSales),
      making_cost: round2(makingCost),
      profit: round2(totalSales - makingCost),
      margin: marginOf(totalSales, makingCost),
      orders_received: booked.length,
      orders_closed: input.orders.filter((o) => !o.is_draft && o.status === "delivered" && inMonth(o.delivered_at)).length,
      new_customers: input.customers.filter((c) => inMonth(c.created_at)).length,
      total_customers: input.customers.filter((c) => c.created_at < end).length,
    },
    weekly: weekly.map((w) => ({ ...w, sales: round2(w.sales), making_cost: round2(w.making_cost) })),
    work_split: [...byWork].map(([work_type, amount]) => ({ work_type, amount: round2(amount) })),
    payment_split: [...byMethod]
      .map(([method, amount]) => ({ method, amount: round2(amount) }))
      .sort((a, b) => b.amount - a.amount),
    outfits: [...byOutfit]
      .map(([outfit, r]) => ({
        outfit,
        pieces: r.pieces,
        revenue: round2(r.revenue),
        making_cost: round2(r.making_cost),
        profit: round2(r.revenue - r.making_cost),
        margin: marginOf(r.revenue, r.making_cost),
        avg_price: r.pieces > 0 ? round2(r.revenue / r.pieces) : 0,
        avg_cost: r.pieces > 0 ? round2(r.making_cost / r.pieces) : 0,
      }))
      .sort((a, b) => b.revenue - a.revenue || a.outfit.localeCompare(b.outfit)),
    cost_by_category: [...byCategory]
      .map(([category, amount]) => ({ category, amount: round2(amount) }))
      .sort((a, b) => b.amount - a.amount),
    top_customers: [...byCustomer]
      .map(([id, r]) => {
        const c = customerById.get(id);
        return { id, name: c?.name ?? "Unknown", phone: c?.phone ?? "", sales: round2(r.sales), profit: round2(r.sales - r.cost), orders: r.orders };
      })
      .sort((a, b) => b.sales - a.sales || a.name.localeCompare(b.name))
      .slice(0, 5),
  };
}
