export type Gender = "male" | "female" | "other";
export const GENDERS: Gender[] = ["male", "female", "other"];

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  // House number / landmark line; city, state and postal code are separate (as in Darzee).
  address: string | null;
  notes: string | null;
  // Local noon on the birthday, so the date never shifts across time zones.
  dob: number | null;
  gender: Gender | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  created_at: number;
  updated_at: number;
  deleted_at: number | null;
}

export interface CustomerCreateInput {
  name: string;
  phone: string;
  email?: string;
  address?: string;
  notes?: string;
  dob?: number | null;
  gender?: Gender | null;
  city?: string;
  state?: string;
  postal_code?: string;
}

export type CustomerUpdateInput = Partial<CustomerCreateInput>;

// Customer list row: orders and dues at a glance (drafts and cancelled orders excluded).
export interface CustomerListItem extends Customer {
  order_count: number;
  last_order_date: number | null;
  pending: number;
}

// Customer profile stats. Making cost and profit are internal, never shown to the customer.
export interface CustomerStats {
  orders: number;
  revenue: number;
  pending: number;
  making_cost: number;
  profit: number;
  // Profit as % of revenue, 0.1 precision; null with no revenue.
  margin: number | null;
  last_order_date: number | null;
}

export type GarmentCategory = "men" | "women" | "kids" | "unisex";

export interface GarmentTemplate {
  id: string;
  name: string;
  category: GarmentCategory;
  is_builtin: number;
  created_at: number;
  updated_at: number;
  field_count?: number;
}

export interface GarmentTemplateWithFields extends GarmentTemplate {
  fields: MeasurementField[];
}

export interface MeasurementField {
  id: string;
  template_id: string;
  label: string;
  unit: string;
  sort_order: number;
  created_at: number;
}

export interface Measurement {
  id: string;
  customer_id: string;
  template_id: string;
  name: string;
  notes: string | null;
  created_at: number;
  updated_at: number;
  deleted_at: number | null;
}

export interface MeasurementValue {
  id: string;
  measurement_id: string;
  field_id: string;
  value: number;
}

export interface MeasurementWithTemplate extends Measurement {
  template_name: string;
  template_category: GarmentCategory;
  value_count: number;
  has_photo: boolean;
}

export interface MeasurementValueWithField extends MeasurementValue {
  label: string;
  unit: string;
  sort_order: number;
}

export interface MeasurementWithDetails extends MeasurementWithTemplate {
  values: MeasurementValueWithField[];
  // Photo of the paper measurement slip (JPEG data URL), if one was added.
  photo: string | null;
}

export interface Order {
  id: string;
  customer_id: string;
  order_no: string;
  status: OrderStatus;
  order_date: number;
  delivery_date: number;
  total_amount: number;
  amount_paid: number;
  // Internal: Σ item making_cost. Never shown to customers.
  making_cost: number;
  // Saved but not confirmed: order_no is a DRAFT- placeholder until confirmed.
  is_draft: boolean;
  // When the order was handed over; null unless status is "delivered".
  delivered_at: number | null;
  notes: string | null;
  created_at: number;
  updated_at: number;
  deleted_at: number | null;
}

// Darzee's workflow. "ready" is Darzee's "Completed".
export type OrderStatus = "accepted" | "cutting" | "stitching" | "finishing" | "ready" | "delivered" | "cancelled";

export const ORDER_STATUSES: OrderStatus[] = [
  "accepted",
  "cutting",
  "stitching",
  "finishing",
  "ready",
  "delivered",
  "cancelled",
];

export const ITEM_STATUSES: ItemStatus[] = ["accepted", "cutting", "stitching", "finishing", "ready", "delivered"];

// Row shape for the orders list (joins the customer name + item count).
export interface OrderWithSummary extends Order {
  customer_name: string;
  customer_phone: string;
  item_count: number;
  // Earliest trial date across the order's items (null when none has one).
  trial_date: number | null;
  // Light item rows for the expandable sub-rows in the orders list.
  items: OrderSummaryItem[];
}

export interface OrderSummaryItem {
  id: string;
  description: string;
  template_name: string;
  qty: number;
  amount: number;
  making_cost: number;
  status: ItemStatus;
  work_type: WorkType;
  trial_date: number | null;
  // Already resolved: the item's own date, else the order's.
  delivery_date: number;
  is_priority: boolean;
}

// Darzee's order tabs. Derived from status / dates / balance, never stored.
//   active: not draft, not delivered/cancelled · past_due: active and delivery before today
//   upcoming: active and delivery today or later · pending_payment: ready/delivered with a balance
//   delivered · draft · cancelled
export type OrderTab = "active" | "past_due" | "upcoming" | "pending_payment" | "delivered" | "draft" | "cancelled";

export const ORDER_TABS: OrderTab[] = ["active", "past_due", "upcoming", "pending_payment", "delivered", "draft", "cancelled"];

export type OrderTabCounts = Record<OrderTab, number>;

export interface OrderItem {
  id: string;
  order_id: string;
  template_id: string;
  measurement_id: string | null;
  description: string;
  qty: number;
  unit_price: number;
  amount: number;
  // Internal: qty × Σ cost line amounts (per piece).
  making_cost: number;
  status: ItemStatus;
  work_type: WorkType;
  trial_date: number | null;
  // null => follows the order's delivery date.
  delivery_date: number | null;
  is_priority: boolean;
  special_instructions: string | null;
  // { "<set>.<group>": "<choice>" }, e.g. { "shirt.collar": "Mandarin" }. See shared/data/stitchOptions.
  stitch_options: Record<string, string>;
  notes: string | null;
  created_at: number;
}

export type ItemStatus = "accepted" | "cutting" | "stitching" | "finishing" | "ready" | "delivered";

export type WorkType = "stitching" | "alteration";

export const WORK_TYPES: WorkType[] = ["stitching", "alteration"];

// Extra billed to the customer on one item (lining, piping, urgent fee). Not making cost.
export interface ChargeLine {
  label: string;
  amount: number;
}

export interface OrderItemCharge extends ChargeLine {
  id: string;
  order_item_id: string;
  sort_order: number;
  created_at: number;
}

export interface Payment {
  id: string;
  order_id: string;
  amount: number;
  method: PaymentMethod;
  upi_ref: string | null;
  paid_at: number;
  note: string | null;
  created_at: number;
}

export type PaymentMethod = "cash" | "upi" | "card" | "bank";

export const PAYMENT_METHODS: PaymentMethod[] = ["cash", "upi", "card", "bank"];

// Customer profile → Payments tab row.
export interface PaymentWithOrder extends Payment {
  order_no: string;
}

// ---------------------------------------------------------------------------
// Making cost (internal — never on invoices, WhatsApp or UPI)
// ---------------------------------------------------------------------------

export type CostCategory = "labour" | "fabric" | "material" | "other";

export const COST_CATEGORIES: CostCategory[] = ["labour", "fabric", "material", "other"];

// One cost line; `amount` is per piece.
export interface CostLine {
  category: CostCategory;
  label: string;
  amount: number;
}

export interface GarmentCostDefault extends CostLine {
  id: string;
  template_id: string;
  sort_order: number;
  created_at: number;
  updated_at: number;
}

export interface OrderItemCost extends CostLine {
  id: string;
  order_item_id: string;
  sort_order: number;
  created_at: number;
}

// Fully-hydrated order for the detail page / WhatsApp invoice text.
export interface OrderWithDetails extends Order {
  customer: Customer;
  items: (OrderItem & {
    template: GarmentTemplate;
    costs: OrderItemCost[];
    charges: OrderItemCharge[];
    measurement?: Measurement & { values: MeasurementValueWithField[] };
  })[];
  payments: Payment[];
  business_name?: string;
}

export interface Media {
  id: string;
  entity_type: "customer" | "measurement" | "order" | "order_item";
  entity_id: string;
  file_path: string;
  kind: "photo" | "cloth_reference" | "invoice";
  created_at: number;
}

export interface Settings {
  // Empty = the default "Darzi Backups" folder in Documents.
  backup_folder: string;
  upi_vpa: string;
  business_name: string;
  // Printed on invoices.
  business_phone: string;
  business_address: string;
  // Invoice footer, one term per line ("Friday holiday", "Collect within 3 months"…).
  invoice_terms: string;
  // Small JPEG/PNG data URL shown top-right on invoices; "" = initials badge.
  shop_logo: string;
  theme: "light" | "dark" | "system";
  backup_retention_count: number;
}

// manual = Backup Now, auto = the daily one at launch, before-restore = safety copy taken
// automatically before a restore replaces the data.
export type BackupKind = "manual" | "auto" | "before-restore";

export interface BackupSnapshot {
  path: string;
  size: number;
  created_at: number;
  kind: BackupKind;
}

// What a backup file contains, shown before restoring it.
export interface BackupInfo {
  path: string;
  schema_version: number;
  customers: number;
  orders: number;
  last_order_date: number | null;
}

// Pagination
export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}