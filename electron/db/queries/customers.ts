import { db } from "../index.js";
import { Customer, CustomerListItem, CustomerStats, PaginatedResponse } from "../../../shared/types/index.js";
import type { CustomerCreateInput, CustomerUpdateInput } from "../../../shared/schemas/customer.js";
import { buildCustomerStats, type CustomerStatsOrderRow } from "../../../shared/customerStats.js";
import { randomUUID } from "crypto";

const now = () => Date.now();

// Orders that count toward a customer's numbers (as on the dashboard): not drafts, not cancelled.
const COUNTED = "o.customer_id = c.id AND o.deleted_at IS NULL AND o.is_draft = 0 AND o.status != 'cancelled'";

export function listCustomers(params: { search?: string; page: number; pageSize: number }): PaginatedResponse<CustomerListItem> {
  const { search, page, pageSize } = params;
  const offset = (page - 1) * pageSize;

  let where = "WHERE c.deleted_at IS NULL";
  const args: unknown[] = [];

  if (search) {
    where += " AND (c.name LIKE ? OR c.phone LIKE ?)";
    const term = `%${search}%`;
    args.push(term, term);
  }

  const total = db.prepare(`SELECT COUNT(*) as count FROM customers c ${where}`).get(...args) as { count: number };

  const rows = db.prepare(
    `SELECT c.*,
       (SELECT COUNT(*) FROM orders o WHERE ${COUNTED}) AS order_count,
       (SELECT MAX(o.order_date) FROM orders o WHERE ${COUNTED}) AS last_order_date,
       (SELECT COALESCE(SUM(MAX(0, o.total_amount - o.amount_paid)), 0) FROM orders o WHERE ${COUNTED}) AS pending
     FROM customers c ${where} ORDER BY c.created_at DESC LIMIT ? OFFSET ?`
  ).all(...args, pageSize, offset) as CustomerListItem[];

  return { items: rows.map((r) => ({ ...r, pending: Math.round(r.pending * 100) / 100 })), total: total.count, page, pageSize };
}

export function getCustomer(id: string): Customer | undefined {
  return db.prepare("SELECT * FROM customers WHERE id = ? AND deleted_at IS NULL").get(id) as Customer | undefined;
}

export function customerStats(id: string): CustomerStats | undefined {
  if (!getCustomer(id)) return undefined;
  const rows = db
    .prepare(
      `SELECT status, is_draft, order_date, total_amount, amount_paid, making_cost
       FROM orders WHERE customer_id = ? AND deleted_at IS NULL`
    )
    .all(id) as CustomerStatsOrderRow[];
  return buildCustomerStats(rows);
}

export function createCustomer(input: CustomerCreateInput): Customer {
  const id = randomUUID();
  const timestamp = now();

  db.prepare(`
    INSERT INTO customers (id, name, phone, email, address, notes, dob, gender, city, state, postal_code, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    input.name,
    input.phone,
    input.email || null,
    input.address ?? null,
    input.notes ?? null,
    input.dob ?? null,
    input.gender ?? null,
    input.city ?? null,
    input.state ?? null,
    input.postal_code ?? null,
    timestamp,
    timestamp
  );

  const customer = getCustomer(id);
  if (!customer) throw new Error("Failed to create customer");
  return customer;
}

// Editable columns. An empty string from the form clears the value.
const UPDATABLE = ["name", "phone", "email", "address", "notes", "dob", "gender", "city", "state", "postal_code"] as const;

export function updateCustomer(id: string, input: CustomerUpdateInput): Customer | undefined {
  const timestamp = now();
  const fields: string[] = [];
  const values: unknown[] = [];

  for (const key of UPDATABLE) {
    if (!(key in input)) continue;
    const value = input[key];
    if ((key === "name" || key === "phone") && !value) continue;
    fields.push(`${key} = ?`);
    values.push(value === undefined || value === "" ? null : value);
  }

  if (fields.length === 0) return getCustomer(id);

  fields.push("updated_at = ?");
  values.push(timestamp);
  values.push(id);

  const result = db.prepare(`UPDATE customers SET ${fields.join(", ")} WHERE id = ? AND deleted_at IS NULL`).run(...values);

  if (result.changes === 0) return undefined;
  return getCustomer(id);
}

export function deleteCustomer(id: string): boolean {
  const timestamp = now();
  const result = db.prepare("UPDATE customers SET deleted_at = ? WHERE id = ? AND deleted_at IS NULL").run(timestamp, id);
  return result.changes > 0;
}
