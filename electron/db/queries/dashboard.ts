import { db } from "../index.js";
import {
  buildDashboardSummary,
  monthRange,
  type DashboardCostRow,
  type DashboardCustomerRow,
  type DashboardItemRow,
  type DashboardOrderRow,
  type DashboardPaymentRow,
  type DashboardSummary,
} from "../../../shared/dashboard.js";

// Loads only the month's rows (orders booked or delivered in it, payments taken in it) and
// hands them to the shared calculator.
export function dashboardSummary(month: string): DashboardSummary {
  const { start, end } = monthRange(month);

  const orders = (
    db
      .prepare(
        `SELECT id, customer_id, order_date, total_amount, making_cost, status, is_draft, delivered_at
         FROM orders
         WHERE deleted_at IS NULL
           AND ((order_date >= ? AND order_date < ?) OR (delivered_at >= ? AND delivered_at < ?))`
      )
      .all(start, end, start, end) as Array<Omit<DashboardOrderRow, "is_draft"> & { is_draft: number }>
  ).map((o) => ({ ...o, is_draft: o.is_draft === 1 }));

  const bookedIds = orders.filter((o) => o.order_date >= start && o.order_date < end).map((o) => o.id);
  const placeholders = bookedIds.map(() => "?").join(", ");

  const items: DashboardItemRow[] = bookedIds.length
    ? (db
        .prepare(
          `SELECT i.order_id, t.name AS template_name, i.work_type, i.status, i.qty, i.amount, i.making_cost
           FROM order_items i JOIN garment_templates t ON t.id = i.template_id
           WHERE i.order_id IN (${placeholders})`
        )
        .all(...bookedIds) as DashboardItemRow[])
    : [];

  const costs: DashboardCostRow[] = bookedIds.length
    ? (db
        .prepare(
          `SELECT i.order_id, c.category, SUM(c.amount * i.qty) AS total
           FROM order_item_costs c JOIN order_items i ON i.id = c.order_item_id
           WHERE i.order_id IN (${placeholders})
           GROUP BY i.order_id, c.category`
        )
        .all(...bookedIds) as DashboardCostRow[])
    : [];

  const payments = db
    .prepare(
      `SELECT p.amount, p.method, p.paid_at
       FROM payments p JOIN orders o ON o.id = p.order_id
       WHERE o.deleted_at IS NULL AND p.paid_at >= ? AND p.paid_at < ?`
    )
    .all(start, end) as DashboardPaymentRow[];

  const customers = db
    .prepare("SELECT id, name, phone, created_at FROM customers WHERE deleted_at IS NULL")
    .all() as DashboardCustomerRow[];

  return buildDashboardSummary({ month, orders, items, costs, payments, customers });
}
