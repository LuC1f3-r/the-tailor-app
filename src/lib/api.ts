import type { IPC_API } from "@shared/types/ipc";
import type {
  Customer,
  CustomerListItem,
  GarmentTemplate,
  MeasurementField,
  Measurement,
  MeasurementValue,
  MeasurementValueWithField,
  MeasurementWithDetails,
  Order,
  OrderItem,
  OrderWithSummary,
  OrderWithDetails,
  Payment,
  Settings,
  BackupSnapshot,
  PaginatedResponse,
  CostLine,
  GarmentCostDefault,
  OrderItemCost,
  PaymentWithOrder,
  ChargeLine,
  OrderItemCharge,
  OrderTab,
  OrderTabCounts,
} from "@shared/types";
import { ITEM_STATUSES, ORDER_TABS } from "@shared/types";
import { STARTER_COSTS } from "@shared/data/starterCosts";
import { ADDITIONAL_GARMENTS } from "@shared/data/additionalGarments";
import { buildDashboardSummary } from "@shared/dashboard";
import { buildCustomerStats } from "@shared/customerStats";
import { customerCreateSchema, customerUpdateSchema } from "@shared/schemas/customer";
import { measurementCreateSchema, measurementUpdateSchema } from "@shared/schemas/measurement";
import { settingsSchema } from "@shared/schemas/settings";

declare global {
  interface Window {
    api: IPC_API;
  }
}

function isElectron(): boolean {
  return typeof window !== "undefined" && !!window.api;
}

const browserDemo = import.meta.env.DEV &&
  ["http:", "https:"].includes(window.location.protocol) &&
  !/\bElectron\//i.test(window.navigator.userAgent);

export const hasAppApi = isElectron() || browserDemo;

function delay(ms: number = 200) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

const NO_PROFILE = { dob: null, gender: null, city: null, state: null, postal_code: null } as const;
const mockCustomers: Customer[] = [
  { id: "1", name: "Rajesh Kumar", phone: "9876543210", email: "rajesh@example.com", address: "123 MG Road", notes: "Prefers cotton fabric",
    dob: new Date(1985, 4, 14, 12).getTime(), gender: "male", city: "Bangalore", state: "Karnataka", postal_code: "560001", created_at: Date.now() - 86400000 * 30, updated_at: Date.now() - 86400000 * 5, deleted_at: null },
  { id: "2", name: "Arun Sharma", phone: "8765432109", email: "arun@example.com", address: "456 Brigade Road, Bangalore", notes: "Wedding sherwani measurements", ...NO_PROFILE, created_at: Date.now() - 86400000 * 20, updated_at: Date.now() - 86400000 * 3, deleted_at: null },
  { id: "3", name: "Amit Patel", phone: "7654321098", email: "amit@example.com", address: "789 Koramangala, Bangalore", notes: "Regular shirt orders", ...NO_PROFILE, created_at: Date.now() - 86400000 * 10, updated_at: Date.now() - 86400000 * 1, deleted_at: null },
];

// Built-in garment templates — mirrors the Electron seed data (men / kids / unisex only)
const BUILTIN_TEMPLATE_DEFS: Array<{
  id: string;
  name: string;
  category: GarmentTemplate["category"];
  fields: string[];
}> = [
  // Men
  { id: "t1", name: "Men's Shirt", category: "men", fields: ["Length", "Shoulder", "Chest", "Waist", "Hip / Seat", "Sleeve Length", "Bicep / Cuff", "Neck / Collar", "Front Opening"] },
  { id: "t2", name: "Men's Pant / Trouser", category: "men", fields: ["Length (Outseam)", "Waist", "Hip / Seat", "Thigh", "Knee", "Bottom / Cuff", "Inseam", "Rise"] },
  { id: "t3", name: "Kurta (Men)", category: "men", fields: ["Length", "Shoulder", "Chest", "Waist", "Hip", "Sleeve Length", "Sleeve Opening", "Neck", "Front"] },
  { id: "t4", name: "Kurta Pajama (Men)", category: "men", fields: ["Kurta Length", "Shoulder", "Chest", "Waist", "Hip", "Kurta Sleeve Length", "Sleeve Opening", "Neck", "Front", "Pajama Length", "Pajama Waist", "Pajama Hip", "Pajama Thigh", "Pajama Bottom"] },
  { id: "t5", name: "Sherwani", category: "men", fields: ["Length", "Shoulder", "Chest", "Waist", "Hip", "Sleeve Length", "Sleeve Opening", "Neck", "Collar", "Trouser Length", "Trouser Waist", "Trouser Hip", "Trouser Thigh", "Trouser Bottom", "Trouser Inseam"] },
  { id: "t6", name: "Nehru Jacket / Waistcoat", category: "men", fields: ["Length", "Shoulder", "Chest", "Waist", "Neck"] },
  { id: "t7", name: "Pathani Suit", category: "men", fields: ["Kurta Length", "Shoulder", "Chest", "Waist", "Hip", "Kurta Sleeve Length", "Sleeve Opening", "Neck", "Front", "Salwar Length", "Salwar Waist", "Salwar Hip", "Salwar Thigh", "Salwar Bottom"] },
  { id: "t8", name: "Blazer / Coat", category: "men", fields: ["Length", "Shoulder", "Chest", "Waist", "Hip", "Sleeve Length", "Back Length", "Lapel"] },
  { id: "t9", name: "Suit (2-Piece)", category: "men", fields: ["Coat Length", "Shoulder", "Chest", "Waist", "Hip", "Coat Sleeve Length", "Back Length", "Trouser Length (Outseam)", "Trouser Waist", "Trouser Hip", "Trouser Thigh", "Trouser Knee", "Trouser Bottom", "Trouser Inseam"] },
  { id: "t10", name: "Suit (3-Piece, w/ Waistcoat)", category: "men", fields: ["Coat Length", "Shoulder", "Chest", "Waist", "Hip", "Coat Sleeve Length", "Back Length", "Waistcoat Length (Front)", "Waistcoat Back Length", "Waistcoat Chest", "Waistcoat Waist", "Trouser Length (Outseam)", "Trouser Waist", "Trouser Hip", "Trouser Thigh", "Trouser Knee", "Trouser Bottom", "Trouser Inseam"] },
  { id: "t11", name: "Dhoti", category: "men", fields: ["Waist", "Length"] },
  { id: "t12", name: "Men's Night Suit / Pyjama", category: "men", fields: ["Shirt Length", "Shoulder", "Chest", "Waist", "Hip", "Shirt Sleeve Length", "Neck", "Front", "Pajama Length", "Pajama Waist", "Pajama Hip", "Pajama Bottom"] },
  { id: "t13", name: "Safari Suit", category: "men", fields: ["Jacket Length", "Shoulder", "Chest", "Waist", "Hip", "Sleeve Length", "Collar", "Trouser Length", "Trouser Waist", "Trouser Hip", "Trouser Thigh", "Trouser Bottom"] },
  // Kids
  { id: "t14", name: "Kids' Shirt", category: "kids", fields: ["Length", "Shoulder", "Chest", "Waist", "Sleeve Length", "Neck / Collar"] },
  { id: "t15", name: "Kids' Pant / Shorts", category: "kids", fields: ["Length", "Waist", "Hip", "Thigh", "Bottom"] },
  { id: "t16", name: "Kids' Kurta Pajama", category: "kids", fields: ["Kurta Length", "Shoulder", "Chest", "Waist", "Sleeve Length", "Pajama Length", "Pajama Waist", "Pajama Bottom"] },
  { id: "t17", name: "Kids' Dress / Frock", category: "kids", fields: ["Length", "Shoulder", "Chest", "Waist", "Sleeve Length", "Neck"] },
  // Unisex
  { id: "t18", name: "Wedding Suit", category: "unisex", fields: ["Length", "Shoulder", "Chest", "Waist", "Hip", "Sleeve Length", "Neck", "Trouser Length", "Trouser Waist", "Trouser Hip", "Trouser Bottom"] },
  { id: "t19", name: "Apron", category: "unisex", fields: ["Length", "Chest", "Waist", "Neck Strap", "Waist Strap"] },
];

BUILTIN_TEMPLATE_DEFS.push(
  ...ADDITIONAL_GARMENTS.map((g, i) => ({ id: `t${20 + i}`, name: g.name, category: g.category, fields: g.fields }))
);

const MOCK_NOW = Date.now();

const mockTemplates: GarmentTemplate[] = BUILTIN_TEMPLATE_DEFS.map((t) => ({
  id: t.id,
  name: t.name,
  category: t.category,
  is_builtin: 1,
  created_at: MOCK_NOW,
  updated_at: MOCK_NOW,
  field_count: t.fields.length,
}));

const mockFields: Record<string, MeasurementField[]> = {};
for (const t of BUILTIN_TEMPLATE_DEFS) {
  mockFields[t.id] = t.fields.map((label, i) => ({
    id: `${t.id}-f${i}`,
    template_id: t.id,
    label,
    unit: "inches",
    sort_order: i,
    created_at: MOCK_NOW,
  }));
}

const mockMeasurements: Measurement[] = [
  { id: "m1", customer_id: "1", template_id: "t1", name: "Blue cotton shirt", notes: "Slim fit", created_at: Date.now() - 86400000 * 12, updated_at: Date.now() - 86400000 * 12, deleted_at: null },
  { id: "m2", customer_id: "1", template_id: "t2", name: "Formal trouser", notes: null, created_at: Date.now() - 86400000 * 6, updated_at: Date.now() - 86400000 * 6, deleted_at: null },
  { id: "m3", customer_id: "2", template_id: "t18", name: "Wedding suit", notes: "Delivery before the function", created_at: Date.now() - 86400000 * 3, updated_at: Date.now() - 86400000 * 3, deleted_at: null },
];

function buildValues(templateId: string, measurementId: string, nums: number[]): MeasurementValue[] {
  const fields = mockFields[templateId] || [];
  return fields.map((f, i) => ({
    id: `${measurementId}-v${i}`,
    measurement_id: measurementId,
    field_id: f.id,
    value: nums[i] ?? 0,
  }));
}

// Photo of the paper slip per measurement id (the real app keeps it in a column).
const mockMeasurementPhotos: Record<string, string> = {};

const mockMeasurementValues: Record<string, MeasurementValue[]> = {
  m1: buildValues("t1", "m1", [28, 17, 40, 34, 40, 24, 14, 16, 15]),
  m2: buildValues("t2", "m2", [40, 34, 40, 22, 16, 14, 30, 11]),
  m3: buildValues("t18", "m3", [30, 18, 42, 36, 42, 25, 16, 40, 34, 40, 14]),
};

function measurementWithDetails(id: string): MeasurementWithDetails | null {
  const m = mockMeasurements.find((x) => x.id === id && !x.deleted_at);
  if (!m) return null;
  const template = mockTemplates.find((t) => t.id === m.template_id);
  const values = mockMeasurementValues[id] || [];
  const withField: MeasurementValueWithField[] = values
    .map((v) => {
      const f = (mockFields[m.template_id] || []).find((ff) => ff.id === v.field_id);
      return {
        ...v,
        label: f?.label ?? "",
        unit: f?.unit ?? "inches",
        sort_order: f?.sort_order ?? 0,
      };
    })
    .sort((a, b) => a.sort_order - b.sort_order);

  return {
    ...m,
    template_name: template?.name ?? "",
    template_category: template?.category ?? "unisex",
    value_count: values.length,
    has_photo: !!mockMeasurementPhotos[id],
    photo: mockMeasurementPhotos[id] ?? null,
    values: withField,
  };
}

// First validation message, like the real IPC handlers return.
function invalid(error: { issues: Array<{ message: string }> }, fallback: string) {
  return { success: false as const, error: error.issues[0]?.message ?? fallback };
}

// Orders that count toward a customer's numbers: not drafts, not cancelled (as on the dashboard).
function customerListItem(c: Customer): CustomerListItem {
  const orders = mockOrders.filter((o) => o.customer_id === c.id && !o.deleted_at);
  const stats = buildCustomerStats(orders);
  return { ...c, order_count: stats.orders, last_order_date: stats.last_order_date, pending: stats.pending };
}

// Blank form text clears a column, as in the real update query.
function blankToNull<T extends Record<string, unknown>>(input: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input)) out[k] = v === "" || v === undefined ? null : v;
  return out as T;
}

const mockOrders: Order[] = [
  { id: "o1", customer_id: "1", order_no: "ORD-2025-0001", status: "stitching", order_date: Date.now() - 86400000 * 5, delivery_date: Date.now() + 86400000 * 7, total_amount: 4500, amount_paid: 2000, making_cost: 0, is_draft: false, delivered_at: null, notes: "Cotton fabric", created_at: Date.now() - 86400000 * 5, updated_at: Date.now() - 86400000 * 2, deleted_at: null },
  { id: "o2", customer_id: "2", order_no: "ORD-2025-0002", status: "ready", order_date: Date.now() - 86400000 * 10, delivery_date: Date.now() + 86400000 * 2, total_amount: 12000, amount_paid: 12000, making_cost: 0, is_draft: false, delivered_at: null, notes: "Silk fabric", created_at: Date.now() - 86400000 * 10, updated_at: Date.now() - 86400000 * 1, deleted_at: null },
  { id: "o3", customer_id: "3", order_no: "ORD-2025-0003", status: "accepted", order_date: Date.now() - 86400000 * 2, delivery_date: Date.now() + 86400000 * 14, total_amount: 3200, amount_paid: 1000, making_cost: 0, is_draft: false, delivered_at: null, notes: "Linen fabric", created_at: Date.now() - 86400000 * 2, updated_at: Date.now() - 86400000 * 1, deleted_at: null },
  { id: "o4", customer_id: "1", order_no: "ORD-2025-0004", status: "cutting", order_date: Date.now() - 86400000 * 1, delivery_date: Date.now() + 86400000 * 10, total_amount: 2600, amount_paid: 0, making_cost: 0, is_draft: false, delivered_at: null, notes: null, created_at: Date.now() - 86400000 * 1, updated_at: Date.now() - 86400000 * 1, deleted_at: null },
  { id: "o5", customer_id: "3", order_no: "ORD-2025-0005", status: "delivered", order_date: Date.now() - 86400000 * 30, delivery_date: Date.now() - 86400000 * 5, total_amount: 1800, amount_paid: 1800, making_cost: 0, is_draft: false, delivered_at: Date.now() - 86400000 * 5, notes: null, created_at: Date.now() - 86400000 * 30, updated_at: Date.now() - 86400000 * 5, deleted_at: null },
  { id: "o6", customer_id: "2", order_no: "ORD-2025-0006", status: "cancelled", order_date: Date.now() - 86400000 * 20, delivery_date: Date.now() - 86400000 * 3, total_amount: 5400, amount_paid: 0, making_cost: 0, is_draft: false, delivered_at: null, notes: "Customer cancelled", created_at: Date.now() - 86400000 * 20, updated_at: Date.now() - 86400000 * 3, deleted_at: null },
  { id: "o7", customer_id: "1", order_no: "ORD-2025-0007", status: "accepted", order_date: Date.now(), delivery_date: Date.now() + 86400000 * 21, total_amount: 3900, amount_paid: 1500, making_cost: 0, is_draft: false, delivered_at: null, notes: "Festival order", created_at: Date.now(), updated_at: Date.now(), deleted_at: null },
];

// Darzee item fields for seed rows that don't set them.
const ITEM_DEFAULTS = {
  work_type: "stitching",
  trial_date: null,
  delivery_date: null,
  is_priority: false,
  special_instructions: null,
  stitch_options: {},
} satisfies Partial<OrderItem>;

const mockOrderItems: OrderItem[] = [
  { id: "oi1", order_id: "o1", template_id: "t1", measurement_id: "m1", description: "Men's Shirt - Cotton", qty: 2, unit_price: 1500, amount: 3000, making_cost: 0, status: "stitching", ...ITEM_DEFAULTS, notes: "", created_at: Date.now() - 86400000 * 5 },
  { id: "oi2", order_id: "o1", template_id: "t2", measurement_id: "m2", description: "Men's Trouser - Cotton", qty: 1, unit_price: 1500, amount: 1500, making_cost: 0, status: "cutting", ...ITEM_DEFAULTS, notes: "", created_at: Date.now() - 86400000 * 5 },
  { id: "oi3", order_id: "o2", template_id: "t18", measurement_id: "m3", description: "Wedding Suit - Silk", qty: 1, unit_price: 12000, amount: 12000, making_cost: 0, status: "ready", ...ITEM_DEFAULTS, notes: "", created_at: Date.now() - 86400000 * 10 },
  { id: "oi4", order_id: "o3", template_id: "t3", measurement_id: null, description: "Kurta - Linen", qty: 2, unit_price: 1600, amount: 3200, making_cost: 0, status: "accepted", ...ITEM_DEFAULTS, notes: "", created_at: Date.now() - 86400000 * 2 },
  { id: "oi5", order_id: "o4", template_id: "t8", measurement_id: null, description: "Blazer / Coat - Wool", qty: 1, unit_price: 2600, amount: 2600, making_cost: 0, status: "cutting", ...ITEM_DEFAULTS, notes: "", created_at: Date.now() - 86400000 },
  { id: "oi6", order_id: "o5", template_id: "t14", measurement_id: null, description: "Kids' Shirt - Cotton", qty: 2, unit_price: 900, amount: 1800, making_cost: 0, status: "delivered", ...ITEM_DEFAULTS, notes: "", created_at: Date.now() - 86400000 * 30 },
  { id: "oi7", order_id: "o6", template_id: "t5", measurement_id: null, description: "Sherwani - Banarasi", qty: 1, unit_price: 5400, amount: 5400, making_cost: 0, status: "accepted", ...ITEM_DEFAULTS, notes: "", created_at: Date.now() - 86400000 * 20 },
  { id: "oi8", order_id: "o7", template_id: "t1", measurement_id: "m1", description: "Men's Shirt - Linen", qty: 3, unit_price: 1300, amount: 3900, making_cost: 0, status: "accepted", ...ITEM_DEFAULTS, notes: "", created_at: Date.now() },
];

const mockPayments: Payment[] = [
  { id: "p1", order_id: "o1", amount: 2000, method: "cash", upi_ref: null, paid_at: Date.now() - 86400000 * 3, note: "Advance", created_at: Date.now() - 86400000 * 3 },
  { id: "p2", order_id: "o2", amount: 5000, method: "upi", upi_ref: "UPI123456", paid_at: Date.now() - 86400000 * 8, note: "Partial", created_at: Date.now() - 86400000 * 8 },
  { id: "p3", order_id: "o2", amount: 7000, method: "cash", upi_ref: null, paid_at: Date.now() - 86400000 * 1, note: "Balance", created_at: Date.now() - 86400000 * 1 },
  { id: "p4", order_id: "o3", amount: 1000, method: "upi", upi_ref: "UPI789012", paid_at: Date.now() - 86400000 * 1, note: "Advance", created_at: Date.now() - 86400000 * 1 },
  { id: "p5", order_id: "o5", amount: 1800, method: "cash", upi_ref: null, paid_at: Date.now() - 86400000 * 5, note: "Full payment", created_at: Date.now() - 86400000 * 5 },
  { id: "p6", order_id: "o7", amount: 1500, method: "upi", upi_ref: "UPI445566", paid_at: Date.now() - 86400000, note: "Advance", created_at: Date.now() - 86400000 },
];

// Making cost (internal). Defaults mirror the Electron seed (shared/data/starterCosts.ts).
let mockCostDefaults: GarmentCostDefault[] = mockTemplates.flatMap((t) =>
  (STARTER_COSTS[t.name] ?? []).map((line, i) => ({
    ...line,
    id: `cd-${t.id}-${i}`,
    template_id: t.id,
    sort_order: i,
    created_at: Date.now(),
    updated_at: Date.now(),
  }))
);

let mockItemCosts: OrderItemCost[] = [];
let mockItemCharges: OrderItemCharge[] = [];

function itemCharges(itemId: string): OrderItemCharge[] {
  return mockItemCharges.filter((c) => c.order_item_id === itemId).map((c) => ({ ...c }));
}

// Customer pays qty × price plus the item's extra charges.
function replaceItemCharges(item: OrderItem, lines: ChargeLine[] | undefined): void {
  if (lines) {
    mockItemCharges = mockItemCharges.filter((c) => c.order_item_id !== item.id);
    lines.forEach((line, i) => {
      mockItemCharges.push({ ...line, id: `${item.id}-x${i}-${Date.now()}`, order_item_id: item.id, sort_order: i, created_at: Date.now() });
    });
  }
  item.amount = item.qty * item.unit_price + mockItemCharges.filter((c) => c.order_item_id === item.id).reduce((sum, c) => sum + c.amount, 0);
}

// Order follows its slowest item; cancelled orders stay cancelled (same rule as the SQLite backend).
function syncOrderStatus(orderId: string): void {
  const order = mockOrders.find((o) => o.id === orderId);
  if (!order || order.status === "cancelled") return;
  const items = mockOrderItems.filter((i) => i.order_id === orderId);
  if (items.length === 0) return;
  stampDelivered(order, ITEM_STATUSES[Math.min(...items.map((i) => ITEM_STATUSES.indexOf(i.status)))]);
}

// Same rule as the backend: first delivery time is kept; leaving "delivered" clears it.
function stampDelivered(order: Order, status: Order["status"]): void {
  order.status = status;
  order.delivered_at = status === "delivered" ? (order.delivered_at ?? Date.now()) : null;
}

type NewMockItem = Parameters<IPC_API["orderItems"]["create"]>[0];

function buildMockItem(id: string, orderId: string, it: Omit<NewMockItem, "order_id">, now: number): OrderItem {
  const item: OrderItem = {
    id,
    order_id: orderId,
    template_id: it.template_id,
    measurement_id: it.measurement_id ?? null,
    description: it.description,
    qty: it.qty,
    unit_price: it.unit_price,
    amount: 0,
    making_cost: 0,
    status: "accepted",
    work_type: it.work_type ?? "stitching",
    trial_date: it.trial_date ?? null,
    delivery_date: it.delivery_date ?? null,
    is_priority: it.is_priority ?? false,
    special_instructions: it.special_instructions?.trim() || null,
    stitch_options: { ...(it.stitch_options ?? {}) },
    notes: null,
    created_at: now,
  };
  mockOrderItems.push(item);
  replaceItemCosts(item, it.costs ?? defaultCostLines(item.template_id));
  replaceItemCharges(item, it.charges ?? []);
  return item;
}

function defaultCostLines(templateId: string): CostLine[] {
  return mockCostDefaults
    .filter((d) => d.template_id === templateId)
    .sort((a, b) => a.sort_order - b.sort_order)
    .map(({ category, label, amount }) => ({ category, label, amount }));
}

function itemCosts(itemId: string): OrderItemCost[] {
  return mockItemCosts.filter((c) => c.order_item_id === itemId).map((c) => ({ ...c }));
}

// Cost lines are per piece: making_cost = qty × Σ lines.
function recomputeItemCost(item: OrderItem): void {
  item.making_cost = item.qty * mockItemCosts.filter((c) => c.order_item_id === item.id).reduce((sum, c) => sum + c.amount, 0);
}

function replaceItemCosts(item: OrderItem, lines: CostLine[]): void {
  mockItemCosts = mockItemCosts.filter((c) => c.order_item_id !== item.id);
  lines.forEach((line, i) => {
    mockItemCosts.push({ ...line, id: `${item.id}-c${i}-${Date.now()}`, order_item_id: item.id, sort_order: i, created_at: Date.now() });
  });
  recomputeItemCost(item);
}

const mockSettings: Settings = {
  backup_folder: "",
  upi_vpa: "darzi@upi",
  business_name: "Darzi Tailors",
  business_phone: "98450 12345",
  business_address: "Shop 12, Khade Bazar, Belagavi",
  invoice_terms: "Collect clothes within 3 months of delivery\nFriday holiday",
  shop_logo: "",
  theme: "system",
  backup_retention_count: 20,
};

// Browser preview: backups are simulated (no files); restore needs the desktop app.
const MOCK_BACKUP_FOLDER = "~/Documents/Darzi Backups";
const mockBackupSnapshots: BackupSnapshot[] = [];

function filterAndPaginate<T>(items: T[], search: string = "", page: number = 1, pageSize: number = 20, searchFields: (keyof T)[] = []): PaginatedResponse<T> {
  let filtered = items;
  if (search && searchFields.length > 0) {
    const lowerSearch = search.toLowerCase();
    filtered = items.filter(item => searchFields.some(field => String(item[field]).toLowerCase().includes(lowerSearch)));
  }
  const total = filtered.length;
  const start = (page - 1) * pageSize;
  const paginatedItems = filtered.slice(start, start + pageSize);
  return { items: paginatedItems, total, page, pageSize };
}

// Keep an order's total_amount in sync with the sum of its item amounts.
function recomputeOrderTotal(orderId: string): void {
  const order = mockOrders.find((o) => o.id === orderId);
  if (!order) return;
  const items = mockOrderItems.filter((i) => i.order_id === orderId);
  order.total_amount = items.reduce((sum, i) => sum + i.amount, 0);
  order.making_cost = items.reduce((sum, i) => sum + i.making_cost, 0);
  order.updated_at = Date.now();
}

function recomputeAmountPaid(orderId: string): void {
  const order = mockOrders.find((o) => o.id === orderId);
  if (!order) return;
  order.amount_paid = mockPayments.filter((p) => p.order_id === orderId).reduce((sum, p) => sum + p.amount, 0);
  order.updated_at = Date.now();
}

function addMockPayment(input: Omit<Payment, "id" | "created_at" | "upi_ref" | "note"> & { upi_ref?: string; note?: string }): Payment {
  const payment: Payment = {
    id: `p${Date.now()}${Math.random().toString(36).slice(2, 6)}`,
    order_id: input.order_id,
    amount: input.amount,
    method: input.method,
    upi_ref: input.upi_ref ?? null,
    paid_at: input.paid_at,
    note: input.note ?? null,
    created_at: Date.now(),
  };
  mockPayments.push(payment);
  recomputeAmountPaid(input.order_id);
  return payment;
}

function orderSummary(o: Order): OrderWithSummary {
  const customer = mockCustomers.find((c) => c.id === o.customer_id);
  const items = mockOrderItems.filter((i) => i.order_id === o.id);
  const trials = items.map((i) => i.trial_date).filter((t): t is number => t !== null);
  return {
    ...o,
    customer_name: customer?.name ?? "Unknown",
    customer_phone: customer?.phone ?? "",
    item_count: items.length,
    trial_date: trials.length > 0 ? Math.min(...trials) : null,
    items: items.map((i) => ({
      id: i.id,
      description: i.description,
      template_name: mockTemplates.find((t) => t.id === i.template_id)?.name ?? "",
      qty: i.qty,
      amount: i.amount,
      making_cost: i.making_cost,
      status: i.status,
      work_type: i.work_type,
      trial_date: i.trial_date,
      delivery_date: i.delivery_date ?? o.delivery_date,
      is_priority: i.is_priority,
    })),
  };
}

// Same tab rules as electron/db/queries/orders.ts.
function inTab(o: Order, tab: OrderTab, today: number): boolean {
  const active = !o.is_draft && o.status !== "delivered" && o.status !== "cancelled";
  switch (tab) {
    case "active": return active;
    case "past_due": return active && o.delivery_date < today;
    case "upcoming": return active && o.delivery_date >= today;
    case "pending_payment": return !o.is_draft && (o.status === "ready" || o.status === "delivered") && o.total_amount - o.amount_paid > 0.005;
    case "delivered": return !o.is_draft && o.status === "delivered";
    case "draft": return o.is_draft;
    case "cancelled": return !o.is_draft && o.status === "cancelled";
  }
}

function startOfToday(): number {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function baseOrders(params: { customerId?: string; search?: string }): Order[] {
  let items = mockOrders.filter((o) => !o.deleted_at);
  if (params.customerId) items = items.filter((o) => o.customer_id === params.customerId);
  if (params.search && params.search.trim()) {
    const s = params.search.trim().toLowerCase();
    items = items.filter((o) => {
      const cust = mockCustomers.find((c) => c.id === o.customer_id);
      return o.order_no.toLowerCase().includes(s) || (cust?.name ?? "").toLowerCase().includes(s) || (cust?.phone ?? "").includes(s);
    });
  }
  return items;
}

function orderDetails(id: string): OrderWithDetails | null {
  const order = mockOrders.find((o) => o.id === id && !o.deleted_at);
  if (!order) return null;
  const customer = mockCustomers.find((c) => c.id === order.customer_id);
  if (!customer) return null;
  const items = mockOrderItems
    .filter((i) => i.order_id === id)
    .map((i) => ({
      ...i,
      template: mockTemplates.find((t) => t.id === i.template_id) as GarmentTemplate,
      stitch_options: { ...i.stitch_options },
      costs: itemCosts(i.id),
      charges: itemCharges(i.id),
      measurement: i.measurement_id
        ? (() => {
            const m = mockMeasurements.find((mm) => mm.id === i.measurement_id);
            return m ? { ...m, values: measurementWithDetails(m.id)?.values ?? [] } : undefined;
          })()
        : undefined,
    }));
  const payments = mockPayments
    .filter((p) => p.order_id === id)
    .sort((a, b) => a.paid_at - b.paid_at)
    .map((p) => ({ ...p }));
  return { ...order, customer: { ...customer }, items, payments, business_name: mockSettings.business_name };
}

// A filled-in shirt so the item details show up in the browser preview.
Object.assign(mockOrderItems[0], {
  is_priority: true,
  trial_date: Date.now() + 86400000 * 3,
  special_instructions: "Slim fit, no chest pocket",
  stitch_options: { "shirt.collar": "Mandarin", "shirt.sleeve": "Full", "shirt.cuff": "Rounded" },
});
mockItemCharges.push({ id: "oi1-x0", order_item_id: "oi1", label: "Designer buttons", amount: 200, sort_order: 0, created_at: Date.now() });

for (const item of mockOrderItems) {
  replaceItemCosts(item, defaultCostLines(item.template_id));
  replaceItemCharges(item, undefined);
}
for (const order of mockOrders) {
  recomputeOrderTotal(order.id);
  syncOrderStatus(order.id);
}

function mockOrderNo(orderDate: number): string {
  const prefix = `ORD-${new Date(orderDate).getFullYear()}-`;
  const seq = Math.max(0, ...mockOrders.filter((o) => o.order_no.startsWith(prefix)).map((o) => Number(o.order_no.slice(prefix.length)) || 0));
  return `${prefix}${String(seq + 1).padStart(4, "0")}`;
}

// Handing the order over delivers every piece in it.
function setMockOrderStatus(order: Order, status: Order["status"]): void {
  stampDelivered(order, status);
  if (status === "delivered") {
    for (const item of mockOrderItems) if (item.order_id === order.id) item.status = "delivered";
  }
}

const mockApi: IPC_API = {
  customers: {
    list: async (params) => {
      await delay();
      const page = filterAndPaginate(mockCustomers.filter((c) => !c.deleted_at), params.search || "", params.page, params.pageSize, ["name", "phone"]);
      return { success: true, data: { ...page, items: page.items.map(customerListItem) } };
    },
    get: async (id) => {
      await delay();
      const customer = mockCustomers.find(c => c.id === id && !c.deleted_at);
      return customer ? { success: true, data: { ...customer } } : { success: false, error: "Customer not found" };
    },
    stats: async (id) => {
      await delay();
      if (!mockCustomers.some((c) => c.id === id && !c.deleted_at)) return { success: false, error: "Customer not found" };
      return { success: true, data: buildCustomerStats(mockOrders.filter((o) => o.customer_id === id && !o.deleted_at)) };
    },
    create: async (input) => {
      await delay();
      const parsed = customerCreateSchema.safeParse(input);
      if (!parsed.success) return invalid(parsed.error, "Failed to create customer");
      const v = parsed.data;
      if (mockCustomers.some((c) => c.phone === v.phone)) return { success: false, error: "Phone number already exists" };
      const newCustomer: Customer = {
        id: `${Date.now()}`,
        name: v.name,
        phone: v.phone,
        email: v.email || null,
        address: v.address ?? null,
        notes: v.notes ?? null,
        dob: v.dob ?? null,
        gender: v.gender ?? null,
        city: v.city ?? null,
        state: v.state ?? null,
        postal_code: v.postal_code ?? null,
        created_at: Date.now(),
        updated_at: Date.now(),
        deleted_at: null,
      };
      mockCustomers.unshift(newCustomer);
      return { success: true, data: newCustomer };
    },
    update: async (id, input) => {
      await delay();
      const idx = mockCustomers.findIndex(c => c.id === id && !c.deleted_at);
      if (idx === -1) return { success: false, error: "Customer not found" };
      const parsed = customerUpdateSchema.safeParse(input);
      if (!parsed.success) return invalid(parsed.error, "Failed to update customer");
      const { name, phone, ...rest } = parsed.data;
      if (phone && mockCustomers.some((c) => c.phone === phone && c.id !== id)) return { success: false, error: "Phone number already exists" };
      mockCustomers[idx] = {
        ...mockCustomers[idx],
        ...(name ? { name } : {}),
        ...(phone ? { phone } : {}),
        ...blankToNull(rest),
        updated_at: Date.now(),
      };
      return { success: true, data: { ...mockCustomers[idx] } };
    },
    delete: async (id) => {
      await delay();
      const idx = mockCustomers.findIndex(c => c.id === id);
      if (idx === -1) return { success: false, error: "Not found" };
      mockCustomers[idx] = { ...mockCustomers[idx], deleted_at: Date.now() };
      return { success: true };
    },
  },
  templates: {
    list: async () => {
      await delay();
      // Return fresh copies (like IPC structured-clone) so React Query sees a new
      // reference on every refetch; returning the live array breaks useMemo deps.
      return { success: true, data: mockTemplates.map((t) => ({ ...t })) };
    },
    get: async (id) => {
      await delay();
      const template = mockTemplates.find(t => t.id === id);
      if (!template) return { success: false, error: "Not found" };
      return {
        success: true,
        data: { ...template, fields: (mockFields[id] || []).map((f) => ({ ...f })) },
      };
    },
    create: async (input) => {
      await delay();
      const newTemplate: GarmentTemplate = {
        id: `${Date.now()}`,
        name: input.name,
        category: input.category || "unisex",
        is_builtin: 0,
        created_at: Date.now(),
        updated_at: Date.now(),
        field_count: input.fields.length,
      };
      mockTemplates.push(newTemplate);
      mockFields[newTemplate.id] = input.fields.map((f, i) => ({
        id: `${Date.now()}-${i}`,
        template_id: newTemplate.id,
        ...f,
        created_at: Date.now(),
      }));
      return { success: true, data: newTemplate };
    },
    update: async (id, input) => {
      await delay();
      const idx = mockTemplates.findIndex(t => t.id === id);
      if (idx === -1) return { success: false, error: "Not found" };
      if (mockTemplates[idx].is_builtin) return { success: false, error: "Cannot modify built-in templates" };
      if (input.name) mockTemplates[idx].name = input.name;
      if (input.category) mockTemplates[idx].category = input.category;
      mockTemplates[idx].updated_at = Date.now();
      if (input.fields) {
        mockFields[id] = input.fields.map((f, i) => ({
          id: f.id || `${Date.now()}-${i}`,
          template_id: id,
          ...f,
          created_at: Date.now(),
        }));
        mockTemplates[idx].field_count = input.fields.length;
      }
      return { success: true, data: mockTemplates[idx] };
    },
    delete: async (id) => {
      await delay();
      const idx = mockTemplates.findIndex(t => t.id === id);
      if (idx === -1) return { success: false, error: "Not found" };
      if (mockTemplates[idx].is_builtin) return { success: false, error: "Cannot delete built-in templates" };
      mockTemplates.splice(idx, 1);
      delete mockFields[id];
      return { success: true };
    },
    getFields: async (templateId) => {
      await delay();
      return { success: true, data: (mockFields[templateId] || []).map((f) => ({ ...f })) };
    },
  },
  measurements: {
    listByCustomer: async (customerId) => {
      await delay();
      const items = mockMeasurements
        .filter((m) => m.customer_id === customerId && !m.deleted_at)
        .map((m) => {
          const template = mockTemplates.find((t) => t.id === m.template_id);
          return {
            ...m,
            template_name: template?.name ?? "",
            template_category: template?.category ?? "unisex",
            value_count: (mockMeasurementValues[m.id] || []).length,
            has_photo: !!mockMeasurementPhotos[m.id],
          };
        })
        .sort((a, b) => b.created_at - a.created_at);
      return { success: true, data: items };
    },
    get: async (id) => {
      await delay();
      const details = measurementWithDetails(id);
      if (!details) return { success: false, error: "Not found" };
      return { success: true, data: details };
    },
    getValues: async (measurementId) => {
      await delay();
      const details = measurementWithDetails(measurementId);
      return { success: true, data: details?.values ?? [] };
    },
    create: async (input) => {
      await delay();
      const parsed = measurementCreateSchema.safeParse(input);
      if (!parsed.success) return invalid(parsed.error, "Failed to create measurement");
      const id = `m${Date.now()}`;
      if (input.photo) mockMeasurementPhotos[id] = input.photo;
      const measurement: Measurement = {
        id,
        customer_id: input.customer_id,
        template_id: input.template_id,
        name: input.name,
        notes: input.notes ?? null,
        created_at: Date.now(),
        updated_at: Date.now(),
        deleted_at: null,
      };
      mockMeasurements.push(measurement);
      mockMeasurementValues[id] = input.values.map((v, i) => ({
        id: `${id}-v${i}`,
        measurement_id: id,
        field_id: v.field_id,
        value: v.value,
      }));
      return { success: true, data: measurement };
    },
    update: async (id, input) => {
      await delay();
      const idx = mockMeasurements.findIndex((m) => m.id === id);
      if (idx === -1) return { success: false, error: "Not found" };
      const parsed = measurementUpdateSchema.safeParse(input);
      if (!parsed.success) return invalid(parsed.error, "Failed to update measurement");
      if (input.name !== undefined) mockMeasurements[idx].name = input.name;
      if (input.notes !== undefined) mockMeasurements[idx].notes = input.notes;
      if (input.photo === null) delete mockMeasurementPhotos[id];
      else if (input.photo) mockMeasurementPhotos[id] = input.photo;
      mockMeasurements[idx].updated_at = Date.now();
      if (input.values) {
        mockMeasurementValues[id] = input.values.map((v, i) => ({
          id: `${id}-v${i}`,
          measurement_id: id,
          field_id: v.field_id,
          value: v.value,
        }));
      }
      return { success: true, data: mockMeasurements[idx] };
    },
    delete: async (id) => {
      await delay();
      const idx = mockMeasurements.findIndex((m) => m.id === id);
      if (idx === -1) return { success: false, error: "Not found" };
      mockMeasurements[idx].deleted_at = Date.now();
      return { success: true };
    },
  },
  orders: {
    list: async (params) => {
      await delay();
      const today = startOfToday();
      let items = baseOrders(params);
      if (params.tab && ORDER_TABS.includes(params.tab)) items = items.filter((o) => inTab(o, params.tab as OrderTab, today));
      if (params.status && params.status !== "all") {
        items = items.filter((o) => o.status === params.status);
      }
      if (params.itemStatus) {
        items = items.filter((o) => mockOrderItems.some((i) => i.order_id === o.id && i.status === params.itemStatus));
      }
      if (params.deliveryFrom !== undefined) items = items.filter((o) => o.delivery_date >= (params.deliveryFrom as number));
      if (params.deliveryTo !== undefined) items = items.filter((o) => o.delivery_date <= (params.deliveryTo as number));
      items.sort((a, b) => b.order_date - a.order_date || b.created_at - a.created_at);
      const total = items.length;
      const start = (params.page - 1) * params.pageSize;
      const pageItems = items
        .slice(start, start + params.pageSize)
        .map((o) => orderSummary(o));
      return {
        success: true,
        data: { items: pageItems, total, page: params.page, pageSize: params.pageSize },
      };
    },
    tabCounts: async (params) => {
      await delay();
      const today = startOfToday();
      const orders = baseOrders(params ?? {});
      const data = Object.fromEntries(ORDER_TABS.map((t) => [t, orders.filter((o) => inTab(o, t, today)).length])) as OrderTabCounts;
      return { success: true, data };
    },
    get: async (id) => {
      await delay();
      const data = orderDetails(id);
      return data ? { success: true, data } : { success: false, error: "Not found" };
    },
    create: async (input) => {
      await delay();
      const now = Date.now();
      const id = `o${now}`;
      const order: Order = {
        id,
        customer_id: input.customer_id,
        order_no: input.is_draft ? `DRAFT-${String(now).slice(-8)}` : mockOrderNo(now),
        status: "accepted",
        order_date: input.order_date,
        delivery_date: input.delivery_date,
        total_amount: 0,
        amount_paid: 0,
        making_cost: 0,
        is_draft: input.is_draft === true,
        delivered_at: null,
        notes: input.notes ?? null,
        created_at: now,
        updated_at: now,
        deleted_at: null,
      };
      mockOrders.push(order);
      input.items.forEach((it, i) => buildMockItem(`${order.id}i${i}`, order.id, it, now));
      recomputeOrderTotal(order.id);
      if (input.advance) {
        addMockPayment({ order_id: order.id, amount: input.advance.amount, method: input.advance.method, upi_ref: input.advance.upi_ref, paid_at: now, note: "Advance" });
      }
      return { success: true, data: { ...order } };
    },
    update: async (id, input) => {
      await delay();
      const order = mockOrders.find((o) => o.id === id);
      if (!order) return { success: false, error: "Not found" };
      if (input.delivery_date !== undefined) order.delivery_date = input.delivery_date;
      if (input.notes !== undefined) order.notes = input.notes;
      if (input.status !== undefined) setMockOrderStatus(order, input.status);
      order.updated_at = Date.now();
      return { success: true, data: { ...order } };
    },
    updateStatus: async (id, status) => {
      await delay();
      const order = mockOrders.find((o) => o.id === id);
      if (!order) return { success: false, error: "Not found" };
      setMockOrderStatus(order, status);
      order.updated_at = Date.now();
      return { success: true, data: { ...order } };
    },
    confirm: async (id) => {
      await delay();
      const order = mockOrders.find((o) => o.id === id && !o.deleted_at);
      if (!order) return { success: false, error: "Order not found" };
      if (order.is_draft) {
        order.is_draft = false;
        order.order_no = mockOrderNo(order.order_date);
        order.updated_at = Date.now();
      }
      return { success: true, data: { ...order } };
    },
    delete: async (id) => {
      await delay();
      const order = mockOrders.find((o) => o.id === id);
      if (!order) return { success: false, error: "Not found" };
      order.deleted_at = Date.now();
      return { success: true };
    },
  },
  orderItems: {
    create: async (input) => {
      await delay();
      const order = mockOrders.find((o) => o.id === input.order_id);
      if (!order) return { success: false, error: "Order not found" };
      const now = Date.now();
      const item = buildMockItem(`${input.order_id}i${now}`, input.order_id, input, now);
      recomputeOrderTotal(input.order_id);
      syncOrderStatus(input.order_id);
      return { success: true, data: { ...item } };
    },
    update: async (id, input) => {
      await delay();
      const item = mockOrderItems.find((i) => i.id === id);
      if (!item) return { success: false, error: "Not found" };
      if (input.description !== undefined) item.description = input.description;
      if (input.qty !== undefined) item.qty = input.qty;
      if (input.unit_price !== undefined) item.unit_price = input.unit_price;
      if (input.measurement_id !== undefined) item.measurement_id = input.measurement_id;
      if (input.status !== undefined) item.status = input.status;
      if (input.notes !== undefined) item.notes = input.notes;
      if (input.work_type !== undefined) item.work_type = input.work_type;
      if (input.trial_date !== undefined) item.trial_date = input.trial_date;
      if (input.delivery_date !== undefined) item.delivery_date = input.delivery_date;
      if (input.is_priority !== undefined) item.is_priority = input.is_priority;
      if (input.special_instructions !== undefined) item.special_instructions = input.special_instructions?.trim() || null;
      if (input.stitch_options !== undefined) item.stitch_options = { ...input.stitch_options };
      if (input.costs) replaceItemCosts(item, input.costs);
      else recomputeItemCost(item);
      replaceItemCharges(item, input.charges);
      recomputeOrderTotal(item.order_id);
      if (input.status !== undefined) syncOrderStatus(item.order_id);
      return { success: true, data: { ...item } };
    },
    updateStatus: async (id, status) => {
      await delay();
      const item = mockOrderItems.find((i) => i.id === id);
      if (!item) return { success: false, error: "Not found" };
      item.status = status;
      recomputeOrderTotal(item.order_id);
      syncOrderStatus(item.order_id);
      return { success: true, data: { ...item } };
    },
    delete: async (id) => {
      await delay();
      const idx = mockOrderItems.findIndex((i) => i.id === id);
      if (idx === -1) return { success: false, error: "Not found" };
      const orderId = mockOrderItems[idx].order_id;
      mockItemCosts = mockItemCosts.filter((c) => c.order_item_id !== id);
      mockItemCharges = mockItemCharges.filter((c) => c.order_item_id !== id);
      mockOrderItems.splice(idx, 1);
      recomputeOrderTotal(orderId);
      syncOrderStatus(orderId);
      return { success: true };
    },
  },
  dashboard: {
    summary: async (month) => {
      await delay();
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return { success: false, error: "Month must look like 2026-10" };
      const orders = mockOrders.filter((o) => !o.deleted_at);
      const live = new Set(orders.map((o) => o.id));
      const items = mockOrderItems.filter((i) => live.has(i.order_id));
      const data = buildDashboardSummary({
        month,
        orders,
        items: items.map((i) => ({
          ...i,
          template_name: mockTemplates.find((t) => t.id === i.template_id)?.name ?? "Other",
        })),
        costs: mockItemCosts.flatMap((c) => {
          const item = items.find((i) => i.id === c.order_item_id);
          return item ? [{ order_id: item.order_id, category: c.category, total: c.amount * item.qty }] : [];
        }),
        payments: mockPayments.filter((p) => live.has(p.order_id)),
        customers: mockCustomers.filter((c) => !c.deleted_at),
      });
      return { success: true, data };
    },
  },
  costDefaults: {
    list: async () => {
      await delay();
      return { success: true, data: mockCostDefaults.map((d) => ({ ...d })) };
    },
    set: async (templateId, lines) => {
      await delay();
      if (!mockTemplates.some((t) => t.id === templateId)) return { success: false, error: "Garment not found" };
      const ts = Date.now();
      const next = lines.map((line, i) => ({ ...line, id: `cd-${templateId}-${i}-${ts}`, template_id: templateId, sort_order: i, created_at: ts, updated_at: ts }));
      mockCostDefaults = [...mockCostDefaults.filter((d) => d.template_id !== templateId), ...next];
      return { success: true, data: next.map((d) => ({ ...d })) };
    },
  },
  payments: {
    listByOrder: async (orderId) => {
      await delay();
      return { success: true, data: mockPayments.filter(p => p.order_id === orderId).map((p) => ({ ...p })) };
    },
    listByCustomer: async (customerId) => {
      await delay();
      const data: PaymentWithOrder[] = mockPayments
        .map((p) => ({ p, order: mockOrders.find((o) => o.id === p.order_id && !o.deleted_at) }))
        .filter((x) => x.order?.customer_id === customerId)
        .map(({ p, order }) => ({ ...p, order_no: order!.order_no }))
        .sort((a, b) => b.paid_at - a.paid_at);
      return { success: true, data };
    },
    create: async (input) => {
      await delay();
      if (!mockOrders.some((o) => o.id === input.order_id && !o.deleted_at)) return { success: false, error: "Order not found" };
      if (!(input.amount > 0)) return { success: false, error: "Amount must be greater than 0" };
      return { success: true, data: { ...addMockPayment(input) } };
    },
    delete: async (id) => {
      await delay();
      const idx = mockPayments.findIndex((p) => p.id === id);
      if (idx === -1) return { success: false, error: "Payment not found" };
      const orderId = mockPayments[idx].order_id;
      mockPayments.splice(idx, 1);
      recomputeAmountPaid(orderId);
      return { success: true };
    },
  },
  backup: {
    create: async () => {
      await delay();
      const created_at = Date.now();
      const snap: BackupSnapshot = { path: `${mockSettings.backup_folder || MOCK_BACKUP_FOLDER}/darzi-backup-${created_at}.db.gz`, size: 48_000, created_at, kind: "manual" };
      mockBackupSnapshots.unshift(snap);
      mockBackupSnapshots.splice(mockSettings.backup_retention_count);
      return { success: true, data: snap };
    },
    list: async () => {
      await delay();
      return { success: true, data: mockBackupSnapshots.map((b) => ({ ...b })) };
    },
    inspect: async (path) => {
      await delay();
      if (!mockBackupSnapshots.some((b) => b.path === path)) return { success: false, error: "Backup file not found" };
      return { success: true, data: { path, schema_version: 6, customers: mockCustomers.filter((c) => !c.deleted_at).length,
        orders: mockOrders.filter((o) => !o.deleted_at).length, last_order_date: Math.max(...mockOrders.map((o) => o.order_date)) } };
    },
    restore: async () => ({ success: false, error: "Restoring works in the desktop app" }),
    pickFile: async () => ({ success: false, error: "Not available in browser" }),
    getFolder: async () => ({ success: true, data: mockSettings.backup_folder || MOCK_BACKUP_FOLDER }),
    setFolder: async (path) => { mockSettings.backup_folder = path; return { success: true }; },
  },
  files: {
    savePdf: async (fileName) => ({ success: true, data: fileName }),
  },
  settings: {
    getAll: async () => {
      await delay();
      return { success: true, data: { ...mockSettings } };
    },
    set: async (key, value) => {
      await delay();
      if (!(key in settingsSchema.shape)) return { success: false, error: `Unknown setting: ${key}` };
      const parsed = settingsSchema.pick({ [key]: true } as never).safeParse({ [key]: value });
      if (!parsed.success) return invalid(parsed.error, "Failed to save setting");
      (mockSettings as any)[key] = value;
      return { success: true };
    },
  },
  dialog: {
    selectFolder: async () => ({ success: false, error: "Not available in browser" }),
    saveFile: async (_options) => ({ success: false, error: "Not available in browser" }),
  },
};

const unavailableApi = new Proxy({} as IPC_API, {
  get() {
    throw new Error("Darzi's local data connection is unavailable.");
  },
});

export const api = window.api ?? (browserDemo ? mockApi : unavailableApi);

// Dev-only QA hook: expose the resolved api instance so the headless browser harness
// (harness.html at the repo root) can read the app's real data layer from the same
// module realm. Tree-shaken out of production builds.
if (import.meta.env.DEV && typeof window !== "undefined") {
  (window as unknown as { __api?: unknown }).__api = api;
}

export { isElectron };
