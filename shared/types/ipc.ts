import type {
  Customer,
  CustomerListItem,
  CustomerStats,
  GarmentTemplate,
  GarmentTemplateWithFields,
  GarmentCategory,
  MeasurementField,
  Measurement,
  MeasurementWithTemplate,
  MeasurementWithDetails,
  MeasurementValueWithField,
  Order,
  OrderItem,
  OrderWithSummary,
  OrderWithDetails,
  Payment,
  Settings,
  BackupSnapshot,
  BackupInfo,
  PaginatedResponse,
  OrderStatus,
  ItemStatus,
  PaymentMethod,
  CostLine,
  GarmentCostDefault,
  PaymentWithOrder,
  WorkType,
  ChargeLine,
  OrderTab,
  OrderTabCounts,
} from "../types";
import type { DashboardSummary } from "../dashboard";

export interface OrderListParams {
  // Exact order status (kept for older callers; tabs are the main filter now).
  status?: string;
  tab?: OrderTab;
  // Orders with at least one item in this status ("Outfit Status" filter).
  itemStatus?: string;
  // Delivery date window, unix ms inclusive (Pending Payment / Delivered filter).
  deliveryFrom?: number;
  deliveryTo?: number;
  customerId?: string;
  search?: string;
  page: number;
  pageSize: number;
}

// Item fields from Darzee's outfit form. All optional; null clears a date / instructions.
export interface OrderItemDetailsInput {
  work_type?: WorkType;
  trial_date?: number | null;
  delivery_date?: number | null;
  is_priority?: boolean;
  special_instructions?: string | null;
  stitch_options?: Record<string, string>;
  // Replaces all charge lines when present.
  charges?: ChargeLine[];
}

export interface CustomerCreateInput {
  name: string;
  phone: string;
  email?: string;
  address?: string;
  notes?: string;
}

export interface CustomerUpdateInput {
  name?: string;
  phone?: string;
  email?: string;
  address?: string;
  notes?: string;
}

export interface TemplateCreateInput {
  name: string;
  category: GarmentCategory;
  fields: Array<{ label: string; unit: string; sort_order: number }>;
}

export interface TemplateUpdateInput {
  name?: string;
  category?: GarmentCategory;
  fields?: Array<{ id?: string; label: string; unit: string; sort_order: number }>;
}

export interface MeasurementCreateInput {
  customer_id: string;
  template_id: string;
  name: string;
  notes?: string;
  values: Array<{ field_id: string; value: number }>;
  // Photo of the paper slip (JPEG data URL).
  photo?: string | null;
}

export interface MeasurementUpdateInput {
  name?: string;
  notes?: string;
  // null removes the photo; undefined keeps it.
  photo?: string | null;
  values?: Array<{ field_id: string; value: number }>;
}

export interface OrderCreateInput {
  customer_id: string;
  order_date: number;
  delivery_date: number;
  notes?: string;
  items: Array<OrderItemDetailsInput & {
    template_id: string;
    measurement_id?: string;
    description: string;
    qty: number;
    unit_price: number;
    // Omitted => copy the garment's default making costs. [] => no cost.
    costs?: CostLine[];
  }>;
  // Recorded as the order's first payment.
  advance?: { amount: number; method: PaymentMethod; upi_ref?: string };
  is_draft?: boolean;
}

export interface OrderUpdateInput {
  delivery_date?: number;
  notes?: string;
  status?: OrderStatus;
}

export interface OrderItemCreateInput extends OrderItemDetailsInput {
  order_id: string;
  template_id: string;
  measurement_id?: string;
  description: string;
  qty: number;
  unit_price: number;
  costs?: CostLine[];
}

export interface OrderItemUpdateInput extends OrderItemDetailsInput {
  description?: string;
  qty?: number;
  unit_price?: number;
  measurement_id?: string | null;
  status?: ItemStatus;
  notes?: string;
  // Replaces all cost lines when present.
  costs?: CostLine[];
}

export interface PaymentCreateInput {
  order_id: string;
  amount: number;
  method: PaymentMethod;
  upi_ref?: string;
  paid_at: number;
  note?: string;
}

export interface BackupFolderResult {
  success: boolean;
  data?: string;
  error?: string;
}

export type BackupSnapshotResult = BackupSnapshot;

export interface IPC_API {
  customers: {
    list: (params: { search?: string; page: number; pageSize: number }) => Promise<{ success: boolean; data?: PaginatedResponse<CustomerListItem>; error?: string }>;
    get: (id: string) => Promise<{ success: boolean; data?: Customer; error?: string }>;
    // Pending, revenue, making cost, profit and order count for the profile.
    stats: (id: string) => Promise<{ success: boolean; data?: CustomerStats; error?: string }>;
    create: (input: CustomerCreateInput) => Promise<{ success: boolean; data?: Customer; error?: string }>;
    update: (id: string, input: CustomerUpdateInput) => Promise<{ success: boolean; data?: Customer; error?: string }>;
    delete: (id: string) => Promise<{ success: boolean; error?: string }>;
  };
  templates: {
    list: () => Promise<{ success: boolean; data?: GarmentTemplate[]; error?: string }>;
    get: (id: string) => Promise<{ success: boolean; data?: GarmentTemplateWithFields; error?: string }>;
    create: (input: TemplateCreateInput) => Promise<{ success: boolean; data?: GarmentTemplate; error?: string }>;
    update: (id: string, input: TemplateUpdateInput) => Promise<{ success: boolean; data?: GarmentTemplate; error?: string }>;
    delete: (id: string) => Promise<{ success: boolean; error?: string }>;
    getFields: (templateId: string) => Promise<{ success: boolean; data?: MeasurementField[]; error?: string }>;
  };
  measurements: {
    listByCustomer: (customerId: string) => Promise<{ success: boolean; data?: MeasurementWithTemplate[]; error?: string }>;
    get: (id: string) => Promise<{ success: boolean; data?: MeasurementWithDetails; error?: string }>;
    create: (input: MeasurementCreateInput) => Promise<{ success: boolean; data?: Measurement; error?: string }>;
    update: (id: string, input: MeasurementUpdateInput) => Promise<{ success: boolean; data?: Measurement; error?: string }>;
    delete: (id: string) => Promise<{ success: boolean; error?: string }>;
    getValues: (measurementId: string) => Promise<{ success: boolean; data?: MeasurementValueWithField[]; error?: string }>;
  };
  orders: {
    list: (params: OrderListParams) => Promise<{ success: boolean; data?: PaginatedResponse<OrderWithSummary>; error?: string }>;
    // Count per tab for the same search / customer (tab badges).
    tabCounts: (params: { search?: string; customerId?: string }) => Promise<{ success: boolean; data?: OrderTabCounts; error?: string }>;
    get: (id: string) => Promise<{ success: boolean; data?: OrderWithDetails; error?: string }>;
    create: (input: OrderCreateInput) => Promise<{ success: boolean; data?: Order; error?: string }>;
    update: (id: string, input: OrderUpdateInput) => Promise<{ success: boolean; data?: Order; error?: string }>;
    updateStatus: (id: string, status: OrderStatus) => Promise<{ success: boolean; data?: Order; error?: string }>;
    // Turns a draft into a real order with the next ORD- number.
    confirm: (id: string) => Promise<{ success: boolean; data?: Order; error?: string }>;
    delete: (id: string) => Promise<{ success: boolean; error?: string }>;
  };
  orderItems: {
    create: (input: OrderItemCreateInput) => Promise<{ success: boolean; data?: OrderItem; error?: string }>;
    update: (id: string, input: OrderItemUpdateInput) => Promise<{ success: boolean; data?: OrderItem; error?: string }>;
    delete: (id: string) => Promise<{ success: boolean; error?: string }>;
    updateStatus: (id: string, status: ItemStatus) => Promise<{ success: boolean; data?: OrderItem; error?: string }>;
  };
  dashboard: {
    // One month's KPIs and splits; month is "YYYY-MM" in local time.
    summary: (month: string) => Promise<{ success: boolean; data?: DashboardSummary; error?: string }>;
  };
  costDefaults: {
    // Every garment's default making-cost lines (per piece), sorted by template + sort_order.
    list: () => Promise<{ success: boolean; data?: GarmentCostDefault[]; error?: string }>;
    // Replaces one garment's default lines.
    set: (templateId: string, lines: CostLine[]) => Promise<{ success: boolean; data?: GarmentCostDefault[]; error?: string }>;
  };
  payments: {
    listByOrder: (orderId: string) => Promise<{ success: boolean; data?: Payment[]; error?: string }>;
    listByCustomer: (customerId: string) => Promise<{ success: boolean; data?: PaymentWithOrder[]; error?: string }>;
    create: (input: PaymentCreateInput) => Promise<{ success: boolean; data?: Payment; error?: string }>;
    delete: (id: string) => Promise<{ success: boolean; error?: string }>;
  };
  backup: {
    // Backs up to the backup folder now; old ones beyond the retention count are removed.
    create: () => Promise<{ success: boolean; data?: BackupSnapshotResult; error?: string }>;
    list: () => Promise<{ success: boolean; data?: BackupSnapshot[]; error?: string }>;
    // Checks a backup file and says what's in it (before restoring).
    inspect: (path: string) => Promise<{ success: boolean; data?: BackupInfo; error?: string }>;
    // Takes a safety backup of the current data, then restarts the app on the chosen backup.
    restore: (path: string) => Promise<{ success: boolean; data?: { relaunching: boolean }; error?: string }>;
    // File picker for a backup kept somewhere else (pen drive, Downloads).
    pickFile: () => Promise<{ success: boolean; data?: string; error?: string }>;
    // The folder in use (the setting, or the default in Documents).
    getFolder: () => Promise<{ success: boolean; data?: string; error?: string }>;
    setFolder: (path: string) => Promise<{ success: boolean; error?: string }>;
  };
  files: {
    // Save dialog, then writes the bytes (invoice PDFs). data = the saved path.
    savePdf: (fileName: string, bytes: Uint8Array) => Promise<{ success: boolean; data?: string; error?: string }>;
  };
  settings: {
    getAll: () => Promise<{ success: boolean; data?: Settings; error?: string }>;
    set: (key: string, value: unknown) => Promise<{ success: boolean; error?: string }>;
  };
  dialog: {
    selectFolder: () => Promise<{ success: boolean; data?: string; error?: string }>;
    saveFile: (options: { defaultPath: string; filters: Array<{ name: string; extensions: string[] }> }) => Promise<{ success: boolean; data?: string; error?: string }>;
  };
}