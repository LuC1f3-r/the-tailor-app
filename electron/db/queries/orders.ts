import { db } from "../index.js";
import { randomUUID } from "crypto";
import { getMeasurementValues } from "./measurements.js";
import { getCostDefaultLines } from "./costs.js";
import type {
  CostLine,
  Customer,
  GarmentTemplate,
  Measurement,
  ChargeLine,
  Order,
  OrderItem,
  OrderItemCharge,
  OrderItemCost,
  OrderStatus,
  ItemStatus,
  OrderSummaryItem,
  OrderTab,
  OrderTabCounts,
  OrderWithSummary,
  OrderWithDetails,
  Payment,
  PaymentWithOrder,
  PaginatedResponse,
} from "../../../shared/types/index.js";
import { ITEM_STATUSES } from "../../../shared/types/index.js";
import type {
  OrderCreateInput,
  OrderUpdateInput,
  OrderItemCreateInput,
  OrderItemUpdateInput,
} from "../../../shared/schemas/order.js";
import type { PaymentCreateInput } from "../../../shared/schemas/payment.js";
import type { OrderListParams } from "../../../shared/types/ipc.js";

const now = () => Date.now();

export type { OrderListParams };

// SQLite hands back 0/1 for booleans and TEXT for the stitch-options JSON.
type OrderRow = Omit<Order, "is_draft"> & { is_draft: number };
type ItemRow = Omit<OrderItem, "is_priority" | "stitch_options"> & { is_priority: number; stitch_options: string };

function toOrder<T extends OrderRow>(row: T): Omit<T, "is_draft"> & { is_draft: boolean } {
  return { ...row, is_draft: row.is_draft === 1 };
}

function parseStitchOptions(json: string): Record<string, string> {
  try {
    const parsed = JSON.parse(json);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function toItem(row: ItemRow): OrderItem {
  return { ...row, is_priority: row.is_priority === 1, stitch_options: parseStitchOptions(row.stitch_options) };
}

function startOfToday(now: number): number {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

const ACTIVE = "o.is_draft = 0 AND o.status NOT IN ('delivered', 'cancelled')";

// SQL for each Darzee tab; `?` is the start of today (only the date-based tabs use it).
const TAB_SQL: Record<OrderTab, { sql: string; usesToday: boolean }> = {
  active: { sql: ACTIVE, usesToday: false },
  past_due: { sql: `${ACTIVE} AND o.delivery_date < ?`, usesToday: true },
  upcoming: { sql: `${ACTIVE} AND o.delivery_date >= ?`, usesToday: true },
  pending_payment: {
    sql: "o.is_draft = 0 AND o.status IN ('ready', 'delivered') AND o.total_amount - o.amount_paid > 0.005",
    usesToday: false,
  },
  delivered: { sql: "o.is_draft = 0 AND o.status = 'delivered'", usesToday: false },
  draft: { sql: "o.is_draft = 1", usesToday: false },
  cancelled: { sql: "o.is_draft = 0 AND o.status = 'cancelled'", usesToday: false },
};

// Search + customer filters shared by the list and the tab counts.
function baseFilter(params: { customerId?: string; search?: string }): { where: string; args: unknown[] } {
  let where = "WHERE o.deleted_at IS NULL";
  const args: unknown[] = [];
  if (params.customerId) {
    where += " AND o.customer_id = ?";
    args.push(params.customerId);
  }
  if (params.search && params.search.trim()) {
    where += " AND (o.order_no LIKE ? OR c.name LIKE ? OR c.phone LIKE ?)";
    const term = `%${params.search.trim()}%`;
    args.push(term, term, term);
  }
  return { where, args };
}

// ---------------------------------------------------------------------------
// Orders
// ---------------------------------------------------------------------------

export function listOrders(params: OrderListParams, now: number = Date.now()): PaginatedResponse<OrderWithSummary> {
  const { status, tab, itemStatus, deliveryFrom, deliveryTo, page, pageSize } = params;
  const offset = (page - 1) * pageSize;

  let { where, args } = baseFilter(params);

  if (tab && TAB_SQL[tab]) {
    where += ` AND ${TAB_SQL[tab].sql}`;
    if (TAB_SQL[tab].usesToday) args.push(startOfToday(now));
  }
  if (status && status !== "all") {
    where += " AND o.status = ?";
    args.push(status);
  }
  if (itemStatus) {
    where += " AND EXISTS (SELECT 1 FROM order_items fi WHERE fi.order_id = o.id AND fi.status = ?)";
    args.push(itemStatus);
  }
  if (deliveryFrom !== undefined) {
    where += " AND o.delivery_date >= ?";
    args.push(deliveryFrom);
  }
  if (deliveryTo !== undefined) {
    where += " AND o.delivery_date <= ?";
    args.push(deliveryTo);
  }

  const total = db
    .prepare(`SELECT COUNT(*) AS count FROM orders o JOIN customers c ON c.id = o.customer_id ${where}`)
    .get(...args) as { count: number };

  const rows = db
    .prepare(
      `SELECT o.*, c.name AS customer_name, c.phone AS customer_phone,
        (SELECT COUNT(*) FROM order_items i WHERE i.order_id = o.id) AS item_count,
        (SELECT MIN(i.trial_date) FROM order_items i WHERE i.order_id = o.id) AS trial_date
       FROM orders o
       JOIN customers c ON c.id = o.customer_id
       ${where}
       ORDER BY o.order_date DESC, o.created_at DESC
       LIMIT ? OFFSET ?`
    )
    .all(...args, pageSize, offset) as Array<Omit<OrderWithSummary, "is_draft" | "items"> & { is_draft: number }>;

  const items = listSummaryItems(rows.map((r) => r.id));
  return {
    items: rows.map((r) => ({ ...toOrder(r), items: items.get(r.id) ?? [] })),
    total: total.count,
    page,
    pageSize,
  };
}

// One query for every item on the page, grouped by order.
function listSummaryItems(orderIds: string[]): Map<string, OrderSummaryItem[]> {
  const out = new Map<string, OrderSummaryItem[]>();
  if (orderIds.length === 0) return out;
  const rows = db
    .prepare(
      `SELECT i.id, i.order_id, i.description, t.name AS template_name, i.qty, i.amount, i.making_cost, i.status,
              i.work_type, i.trial_date, COALESCE(i.delivery_date, o.delivery_date) AS delivery_date, i.is_priority
       FROM order_items i
       JOIN orders o ON o.id = i.order_id
       JOIN garment_templates t ON t.id = i.template_id
       WHERE i.order_id IN (${orderIds.map(() => "?").join(", ")})
       ORDER BY i.created_at, i.rowid`
    )
    .all(...orderIds) as Array<Omit<OrderSummaryItem, "is_priority"> & { order_id: string; is_priority: number }>;
  for (const { order_id, is_priority, ...row } of rows) {
    const list = out.get(order_id) ?? [];
    list.push({ ...row, is_priority: is_priority === 1 });
    out.set(order_id, list);
  }
  return out;
}

export function orderTabCounts(params: { customerId?: string; search?: string }, now: number = Date.now()): OrderTabCounts {
  const { where, args } = baseFilter(params);
  const tabs = Object.keys(TAB_SQL) as OrderTab[];
  const select = tabs.map((t) => `COALESCE(SUM(CASE WHEN ${TAB_SQL[t].sql} THEN 1 ELSE 0 END), 0) AS ${t}`).join(",\n  ");
  const todayArgs = tabs.filter((t) => TAB_SQL[t].usesToday).map(() => startOfToday(now));
  return db
    .prepare(`SELECT ${select} FROM orders o JOIN customers c ON c.id = o.customer_id ${where}`)
    .get(...todayArgs, ...args) as OrderTabCounts;
}

export function getOrder(id: string): Order | undefined {
  const row = db.prepare("SELECT * FROM orders WHERE id = ? AND deleted_at IS NULL").get(id) as OrderRow | undefined;
  return row ? toOrder(row) : undefined;
}

export function getOrderWithDetails(id: string): OrderWithDetails | undefined {
  const order = getOrder(id);
  if (!order) return undefined;

  // Not filtered on deleted_at: an order must stay readable even if its customer was later removed.
  const customer = db.prepare("SELECT * FROM customers WHERE id = ?").get(order.customer_id) as Customer | undefined;
  if (!customer) return undefined;

  const getTemplate = db.prepare("SELECT * FROM garment_templates WHERE id = ?");
  const getMeasurementRow = db.prepare("SELECT * FROM measurements WHERE id = ?");

  const items = listOrderItems(id).map((item) => {
    const template = getTemplate.get(item.template_id) as GarmentTemplate;
    const measurementRow = item.measurement_id
      ? (getMeasurementRow.get(item.measurement_id) as Measurement | undefined)
      : undefined;
    const measurement = measurementRow
      ? { ...measurementRow, values: getMeasurementValues(measurementRow.id) }
      : undefined;
    return { ...item, template, costs: listItemCosts(item.id), charges: listItemCharges(item.id), measurement };
  });

  const businessName = db.prepare("SELECT value FROM settings WHERE key = 'business_name'").get() as
    | { value: string }
    | undefined;

  return {
    ...order,
    customer,
    items,
    payments: listPaymentsByOrder(id),
    business_name: businessName?.value || undefined,
  };
}

// ORD-YYYY-NNNN, sequential per year. Counts soft-deleted orders too so numbers are never reused.
function nextOrderNo(orderDate: number): string {
  const year = new Date(orderDate).getFullYear();
  const prefix = `ORD-${year}-`;
  const row = db
    .prepare(
      `SELECT MAX(CAST(substr(order_no, ?) AS INTEGER)) AS seq FROM orders WHERE order_no LIKE ?`
    )
    .get(prefix.length + 1, `${prefix}%`) as { seq: number | null };
  const seq = (row.seq ?? 0) + 1;
  return `${prefix}${String(seq).padStart(4, "0")}`;
}

// Keeps the cached order totals (customer total + internal making cost) in sync with its items.
function recomputeOrderTotals(orderId: string): void {
  db.prepare(
    `UPDATE orders
     SET total_amount = (SELECT COALESCE(SUM(amount), 0) FROM order_items WHERE order_id = ?),
         making_cost = (SELECT COALESCE(SUM(making_cost), 0) FROM order_items WHERE order_id = ?),
         updated_at = ?
     WHERE id = ?`
  ).run(orderId, orderId, now(), orderId);
}

// Cost lines are per piece, so the item's making cost scales with qty.
function recomputeItemCost(itemId: string): void {
  db.prepare(
    `UPDATE order_items
     SET making_cost = qty * (SELECT COALESCE(SUM(amount), 0) FROM order_item_costs WHERE order_item_id = ?)
     WHERE id = ?`
  ).run(itemId, itemId);
}

function replaceItemCosts(itemId: string, lines: CostLine[]): void {
  db.prepare("DELETE FROM order_item_costs WHERE order_item_id = ?").run(itemId);
  const insert = db.prepare(
    `INSERT INTO order_item_costs (id, order_item_id, category, label, amount, sort_order, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  const timestamp = now();
  lines.forEach((line, i) => insert.run(randomUUID(), itemId, line.category, line.label, line.amount, i, timestamp));
  recomputeItemCost(itemId);
}

// What the customer pays for an item: qty × price plus its extra charges (charges aren't per piece).
function recomputeItemAmount(itemId: string): void {
  db.prepare(
    `UPDATE order_items
     SET amount = qty * unit_price + (SELECT COALESCE(SUM(amount), 0) FROM order_item_charges WHERE order_item_id = ?)
     WHERE id = ?`
  ).run(itemId, itemId);
}

function replaceItemCharges(itemId: string, lines: ChargeLine[]): void {
  db.prepare("DELETE FROM order_item_charges WHERE order_item_id = ?").run(itemId);
  const insert = db.prepare(
    `INSERT INTO order_item_charges (id, order_item_id, label, amount, sort_order, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  );
  const timestamp = now();
  lines.forEach((line, i) => insert.run(randomUUID(), itemId, line.label, line.amount, i, timestamp));
}

// Keeps delivered_at in step with a status write. Params: (new status, now). SET expressions see
// the old row, so the new status comes in as a parameter. The first delivery time is kept;
// moving out of "delivered" clears it.
const DELIVERED_AT_SQL = "delivered_at = CASE WHEN ? = 'delivered' THEN COALESCE(delivered_at, ?) ELSE NULL END";

// The order moves with its slowest item (Darzee tracks work per outfit). A cancelled order stays
// cancelled, and an order with no items keeps whatever status it had.
function syncOrderStatus(orderId: string): void {
  const order = db.prepare("SELECT status FROM orders WHERE id = ?").get(orderId) as { status: OrderStatus } | undefined;
  if (!order || order.status === "cancelled") return;
  const statuses = (db.prepare("SELECT status FROM order_items WHERE order_id = ?").all(orderId) as Array<{
    status: ItemStatus;
  }>).map((r) => r.status);
  if (statuses.length === 0) return;
  const slowest = ITEM_STATUSES[Math.min(...statuses.map((st) => ITEM_STATUSES.indexOf(st)))];
  if (slowest !== order.status) {
    db.prepare(`UPDATE orders SET status = ?, ${DELIVERED_AT_SQL}, updated_at = ? WHERE id = ?`).run(slowest, slowest, now(), now(), orderId);
  }
}

function recomputeAmountPaid(orderId: string): void {
  db.prepare(
    `UPDATE orders
     SET amount_paid = (SELECT COALESCE(SUM(amount), 0) FROM payments WHERE order_id = ?),
         updated_at = ?
     WHERE id = ?`
  ).run(orderId, now(), orderId);
}

type NewItem = OrderCreateInput["items"][number];

// Inserts one item with its making costs and charges; callers own the transaction and the
// order-level recompute.
function insertItem(orderId: string, item: NewItem, timestamp: number): string {
  const id = randomUUID();
  db.prepare(
    `INSERT INTO order_items
       (id, order_id, template_id, measurement_id, description, qty, unit_price, amount, status,
        work_type, trial_date, delivery_date, is_priority, special_instructions, stitch_options, notes, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0, 'accepted', ?, ?, ?, ?, ?, ?, NULL, ?)`
  ).run(
    id,
    orderId,
    item.template_id,
    item.measurement_id ?? null,
    item.description,
    item.qty,
    item.unit_price,
    item.work_type ?? "stitching",
    item.trial_date ?? null,
    item.delivery_date ?? null,
    item.is_priority ? 1 : 0,
    item.special_instructions?.trim() || null,
    JSON.stringify(item.stitch_options ?? {}),
    timestamp
  );
  replaceItemCosts(id, item.costs ?? getCostDefaultLines(item.template_id));
  replaceItemCharges(id, item.charges ?? []);
  recomputeItemAmount(id);
  return id;
}

export function createOrder(input: OrderCreateInput): Order {
  const id = randomUUID();
  const timestamp = now();

  const isDraft = input.is_draft === true;

  const tx = db.transaction(() => {
    db.prepare(
      `INSERT INTO orders
         (id, customer_id, order_no, status, order_date, delivery_date, total_amount, amount_paid, is_draft, notes, created_at, updated_at)
       VALUES (?, ?, ?, 'accepted', ?, ?, 0, 0, ?, ?, ?, ?)`
    ).run(
      id,
      input.customer_id,
      // Drafts don't use up an order number; they get one when confirmed.
      isDraft ? draftOrderNo(id) : nextOrderNo(input.order_date),
      input.order_date,
      input.delivery_date,
      isDraft ? 1 : 0,
      input.notes ?? null,
      timestamp,
      timestamp
    );

    for (const item of input.items) insertItem(id, item, timestamp);

    recomputeOrderTotals(id);

    if (input.advance) {
      insertPayment({
        order_id: id,
        amount: input.advance.amount,
        method: input.advance.method,
        upi_ref: input.advance.upi_ref,
        paid_at: timestamp,
        note: "Advance",
      });
    }
  });

  tx();

  const order = getOrder(id);
  if (!order) throw new Error("Failed to create order");
  return order;
}

function draftOrderNo(orderId: string): string {
  return `DRAFT-${orderId.slice(0, 8).toUpperCase()}`;
}

// Gives a draft its real ORD- number (in the year it was booked). No-op for confirmed orders.
export function confirmOrder(id: string): Order | undefined {
  const order = getOrder(id);
  if (!order) return undefined;
  if (!order.is_draft) return order;
  db.transaction(() => {
    db.prepare("UPDATE orders SET order_no = ?, is_draft = 0, updated_at = ? WHERE id = ?").run(
      nextOrderNo(order.order_date),
      now(),
      id
    );
  })();
  return getOrder(id);
}

export function updateOrder(id: string, input: OrderUpdateInput): Order | undefined {
  const fields: string[] = [];
  const values: unknown[] = [];

  if (input.delivery_date !== undefined) { fields.push("delivery_date = ?"); values.push(input.delivery_date); }
  if (input.notes !== undefined) { fields.push("notes = ?"); values.push(input.notes); }
  if (input.status !== undefined) {
    fields.push("status = ?", DELIVERED_AT_SQL);
    values.push(input.status, input.status, now());
  }

  if (fields.length === 0) return getOrder(id);

  fields.push("updated_at = ?");
  values.push(now(), id);

  let changes = 0;
  db.transaction(() => {
    changes = db
      .prepare(`UPDATE orders SET ${fields.join(", ")} WHERE id = ? AND deleted_at IS NULL`)
      .run(...values).changes;
    // Handing the order over delivers every piece in it.
    if (changes > 0 && input.status === "delivered") {
      db.prepare("UPDATE order_items SET status = 'delivered' WHERE order_id = ?").run(id);
    }
  })();
  if (changes === 0) return undefined;
  return getOrder(id);
}

export function updateOrderStatus(id: string, status: OrderStatus): Order | undefined {
  return updateOrder(id, { status });
}

export function deleteOrder(id: string): boolean {
  const result = db
    .prepare("UPDATE orders SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL")
    .run(now(), now(), id);
  return result.changes > 0;
}

// ---------------------------------------------------------------------------
// Order items (no soft delete column on this table; items live and die with their order)
// ---------------------------------------------------------------------------

export function listOrderItems(orderId: string): OrderItem[] {
  return (
    db.prepare("SELECT * FROM order_items WHERE order_id = ? ORDER BY created_at, rowid").all(orderId) as ItemRow[]
  ).map(toItem);
}

export function getOrderItem(id: string): OrderItem | undefined {
  const row = db.prepare("SELECT * FROM order_items WHERE id = ?").get(id) as ItemRow | undefined;
  return row ? toItem(row) : undefined;
}

export function listItemCharges(itemId: string): OrderItemCharge[] {
  return db
    .prepare("SELECT * FROM order_item_charges WHERE order_item_id = ? ORDER BY sort_order")
    .all(itemId) as OrderItemCharge[];
}

export function listItemCosts(itemId: string): OrderItemCost[] {
  return db
    .prepare("SELECT * FROM order_item_costs WHERE order_item_id = ? ORDER BY sort_order")
    .all(itemId) as OrderItemCost[];
}

export function createOrderItem(input: OrderItemCreateInput): OrderItem | undefined {
  if (!getOrder(input.order_id)) return undefined;
  let id = "";

  const tx = db.transaction(() => {
    id = insertItem(input.order_id, input, now());
    recomputeOrderTotals(input.order_id);
    syncOrderStatus(input.order_id);
  });

  tx();
  return getOrderItem(id);
}

export function updateOrderItem(id: string, input: OrderItemUpdateInput): OrderItem | undefined {
  const existing = getOrderItem(id);
  if (!existing) return undefined;

  const qty = input.qty ?? existing.qty;
  const unitPrice = input.unit_price ?? existing.unit_price;

  const fields: string[] = ["qty = ?", "unit_price = ?"];
  const values: unknown[] = [qty, unitPrice];

  if (input.description !== undefined) { fields.push("description = ?"); values.push(input.description); }
  if (input.measurement_id !== undefined) { fields.push("measurement_id = ?"); values.push(input.measurement_id); }
  if (input.status !== undefined) { fields.push("status = ?"); values.push(input.status); }
  if (input.notes !== undefined) { fields.push("notes = ?"); values.push(input.notes); }
  if (input.work_type !== undefined) { fields.push("work_type = ?"); values.push(input.work_type); }
  if (input.trial_date !== undefined) { fields.push("trial_date = ?"); values.push(input.trial_date); }
  if (input.delivery_date !== undefined) { fields.push("delivery_date = ?"); values.push(input.delivery_date); }
  if (input.is_priority !== undefined) { fields.push("is_priority = ?"); values.push(input.is_priority ? 1 : 0); }
  if (input.special_instructions !== undefined) {
    fields.push("special_instructions = ?");
    values.push(input.special_instructions?.trim() || null);
  }
  if (input.stitch_options !== undefined) {
    fields.push("stitch_options = ?");
    values.push(JSON.stringify(input.stitch_options));
  }

  values.push(id);

  const tx = db.transaction(() => {
    db.prepare(`UPDATE order_items SET ${fields.join(", ")} WHERE id = ?`).run(...values);
    if (input.costs) replaceItemCosts(id, input.costs);
    else recomputeItemCost(id); // qty may have changed
    if (input.charges) replaceItemCharges(id, input.charges);
    recomputeItemAmount(id);
    recomputeOrderTotals(existing.order_id);
    if (input.status !== undefined) syncOrderStatus(existing.order_id);
  });

  tx();
  return getOrderItem(id);
}

export function updateOrderItemStatus(id: string, status: ItemStatus): OrderItem | undefined {
  return updateOrderItem(id, { status });
}

export function deleteOrderItem(id: string): boolean {
  const existing = getOrderItem(id);
  if (!existing) return false;

  const tx = db.transaction(() => {
    db.prepare("DELETE FROM order_items WHERE id = ?").run(id);
    recomputeOrderTotals(existing.order_id);
    syncOrderStatus(existing.order_id);
  });

  tx();
  return true;
}

// ---------------------------------------------------------------------------
// Payments
// ---------------------------------------------------------------------------

export function listPaymentsByOrder(orderId: string): Payment[] {
  return db
    // Oldest first: reads as the payment story (advance, then balance).
    .prepare("SELECT * FROM payments WHERE order_id = ? ORDER BY paid_at, created_at")
    .all(orderId) as Payment[];
}

export function listPaymentsByCustomer(customerId: string): PaymentWithOrder[] {
  return db
    .prepare(
      `SELECT p.*, o.order_no
       FROM payments p
       JOIN orders o ON o.id = p.order_id
       WHERE o.customer_id = ? AND o.deleted_at IS NULL
       ORDER BY p.paid_at DESC, p.created_at DESC`
    )
    .all(customerId) as PaymentWithOrder[];
}

// Inserts a payment and refreshes the order's amount_paid. Callers own the transaction.
function insertPayment(input: PaymentCreateInput): string {
  const id = randomUUID();
  db.prepare(
    `INSERT INTO payments (id, order_id, amount, method, upi_ref, paid_at, note, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    input.order_id,
    input.amount,
    input.method,
    input.upi_ref ?? null,
    input.paid_at,
    input.note ?? null,
    now()
  );
  recomputeAmountPaid(input.order_id);
  return id;
}

export function createPayment(input: PaymentCreateInput): Payment | undefined {
  if (!getOrder(input.order_id)) return undefined;
  let id = "";
  db.transaction(() => {
    id = insertPayment(input);
  })();
  return db.prepare("SELECT * FROM payments WHERE id = ?").get(id) as Payment | undefined;
}

export function deletePayment(id: string): boolean {
  const existing = db.prepare("SELECT order_id FROM payments WHERE id = ?").get(id) as
    | { order_id: string }
    | undefined;
  if (!existing) return false;

  const tx = db.transaction(() => {
    db.prepare("DELETE FROM payments WHERE id = ?").run(id);
    recomputeAmountPaid(existing.order_id);
  });

  tx();
  return true;
}
