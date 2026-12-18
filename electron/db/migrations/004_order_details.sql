-- Darzee-style order details.
--   * Statuses: pending -> accepted; adds finishing (both tables) and delivered (items).
--   * orders.is_draft: saved-but-not-confirmed orders (no ORD- number yet).
--   * order_items: work_type, trial/delivery dates, priority, special instructions, stitch options.
--   * order_item_charges: extras billed to the customer (lining, piping...). Not making cost.
--
-- SQLite can't alter a CHECK constraint, so both tables are rebuilt. Foreign keys are switched
-- off first: dropping a parent table with them on would cascade-delete its payments and cost
-- lines. The PRAGMA has no effect inside a transaction, hence the order below.

PRAGMA foreign_keys = OFF;

BEGIN;

CREATE TABLE orders_new (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  order_no TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'accepted'
    CHECK (status IN ('accepted', 'cutting', 'stitching', 'finishing', 'ready', 'delivered', 'cancelled')),
  order_date INTEGER NOT NULL,
  delivery_date INTEGER NOT NULL,
  total_amount REAL NOT NULL DEFAULT 0,
  amount_paid REAL NOT NULL DEFAULT 0,
  making_cost REAL NOT NULL DEFAULT 0,
  is_draft INTEGER NOT NULL DEFAULT 0,
  notes TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER
);

INSERT INTO orders_new
  (id, customer_id, order_no, status, order_date, delivery_date, total_amount, amount_paid,
   making_cost, is_draft, notes, created_at, updated_at, deleted_at)
SELECT id, customer_id, order_no,
       CASE status WHEN 'pending' THEN 'accepted' ELSE status END,
       order_date, delivery_date, total_amount, amount_paid,
       making_cost, 0, notes, created_at, updated_at, deleted_at
FROM orders;

DROP TABLE orders;
ALTER TABLE orders_new RENAME TO orders;

CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(customer_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_order_date ON orders(order_date);
CREATE INDEX IF NOT EXISTS idx_orders_deleted ON orders(deleted_at);
CREATE INDEX IF NOT EXISTS idx_orders_order_no ON orders(order_no);

CREATE TABLE order_items_new (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  template_id TEXT NOT NULL REFERENCES garment_templates(id),
  measurement_id TEXT REFERENCES measurements(id) ON DELETE SET NULL,
  description TEXT NOT NULL,
  qty INTEGER NOT NULL DEFAULT 1,
  unit_price REAL NOT NULL,
  amount REAL NOT NULL,                -- qty × unit_price + Σ charges (what the customer pays)
  making_cost REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'accepted'
    CHECK (status IN ('accepted', 'cutting', 'stitching', 'finishing', 'ready', 'delivered')),
  work_type TEXT NOT NULL DEFAULT 'stitching' CHECK (work_type IN ('stitching', 'alteration')),
  trial_date INTEGER,
  delivery_date INTEGER,               -- NULL => follows the order's delivery date
  is_priority INTEGER NOT NULL DEFAULT 0,
  special_instructions TEXT,
  stitch_options TEXT NOT NULL DEFAULT '{}',  -- JSON: { "shirt.collar": "Mandarin", ... }
  notes TEXT,
  created_at INTEGER NOT NULL
);

INSERT INTO order_items_new
  (id, order_id, template_id, measurement_id, description, qty, unit_price, amount, making_cost,
   status, notes, created_at)
SELECT id, order_id, template_id, measurement_id, description, qty, unit_price, amount, making_cost,
       CASE status WHEN 'pending' THEN 'accepted' ELSE status END,
       notes, created_at
FROM order_items;

DROP TABLE order_items;
ALTER TABLE order_items_new RENAME TO order_items;

CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_measurement ON order_items(measurement_id);

CREATE TABLE IF NOT EXISTS order_item_charges (
  id TEXT PRIMARY KEY,
  order_item_id TEXT NOT NULL REFERENCES order_items(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  amount REAL NOT NULL CHECK (amount >= 0),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_order_item_charges_item ON order_item_charges(order_item_id);

COMMIT;

PRAGMA foreign_keys = ON;
