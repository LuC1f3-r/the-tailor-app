-- Darzi Database Schema v1
-- Run via better-sqlite3 migrations

-- Schema version tracking
CREATE TABLE IF NOT EXISTS schema_version (
  version INTEGER PRIMARY KEY,
  applied_at INTEGER NOT NULL
);

-- Customers
CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  email TEXT,
  address TEXT,
  notes TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER
);

CREATE INDEX IF NOT EXISTS idx_customers_phone ON customers(phone);
CREATE INDEX IF NOT EXISTS idx_customers_deleted ON customers(deleted_at);
CREATE INDEX IF NOT EXISTS idx_customers_name ON customers(name);

-- Garment Templates
CREATE TABLE IF NOT EXISTS garment_templates (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL DEFAULT 'unisex' CHECK (category IN ('men', 'women', 'kids', 'unisex')),
  is_builtin INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- Measurement Fields (per template)
CREATE TABLE IF NOT EXISTS measurement_fields (
  id TEXT PRIMARY KEY,
  template_id TEXT NOT NULL REFERENCES garment_templates(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  unit TEXT NOT NULL DEFAULT 'inches',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_garment_templates_category ON garment_templates(category);
CREATE INDEX IF NOT EXISTS idx_measurement_fields_template ON measurement_fields(template_id);

-- Measurements (customer + template instance)
CREATE TABLE IF NOT EXISTS measurements (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  template_id TEXT NOT NULL REFERENCES garment_templates(id),
  name TEXT NOT NULL,
  notes TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER
);

CREATE INDEX IF NOT EXISTS idx_measurements_customer ON measurements(customer_id);
CREATE INDEX IF NOT EXISTS idx_measurements_template ON measurements(template_id);
CREATE INDEX IF NOT EXISTS idx_measurements_deleted ON measurements(deleted_at);

-- Measurement Values (field-value pairs)
CREATE TABLE IF NOT EXISTS measurement_values (
  id TEXT PRIMARY KEY,
  measurement_id TEXT NOT NULL REFERENCES measurements(id) ON DELETE CASCADE,
  field_id TEXT NOT NULL REFERENCES measurement_fields(id),
  value REAL NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_measurement_values_measurement ON measurement_values(measurement_id);

-- Orders
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  order_no TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'cutting', 'stitching', 'ready', 'delivered', 'cancelled')),
  order_date INTEGER NOT NULL,
  delivery_date INTEGER NOT NULL,
  total_amount REAL NOT NULL DEFAULT 0,
  amount_paid REAL NOT NULL DEFAULT 0,
  notes TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER
);

CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(customer_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_order_date ON orders(order_date);
CREATE INDEX IF NOT EXISTS idx_orders_deleted ON orders(deleted_at);
CREATE INDEX IF NOT EXISTS idx_orders_order_no ON orders(order_no);

-- Order Items
CREATE TABLE IF NOT EXISTS order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  template_id TEXT NOT NULL REFERENCES garment_templates(id),
  measurement_id TEXT REFERENCES measurements(id) ON DELETE SET NULL,
  description TEXT NOT NULL,
  qty INTEGER NOT NULL DEFAULT 1,
  unit_price REAL NOT NULL,
  amount REAL NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'cutting', 'stitching', 'ready')),
  notes TEXT,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_measurement ON order_items(measurement_id);

-- Payments
CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  amount REAL NOT NULL,
  method TEXT NOT NULL CHECK (method IN ('cash', 'upi')),
  upi_ref TEXT,
  paid_at INTEGER NOT NULL,
  note TEXT,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_payments_order ON payments(order_id);
CREATE INDEX IF NOT EXISTS idx_payments_paid_at ON payments(paid_at);

-- Media (photos, cloth references, invoices)
CREATE TABLE IF NOT EXISTS media (
  id TEXT PRIMARY KEY,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('customer', 'measurement', 'order', 'order_item')),
  entity_id TEXT NOT NULL,
  file_path TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('photo', 'cloth_reference', 'invoice')),
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_media_entity ON media(entity_type, entity_id);

-- Settings (key-value store)
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);