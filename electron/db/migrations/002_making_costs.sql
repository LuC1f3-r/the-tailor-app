-- Making cost (internal): what it costs the shop to make each garment.
-- Never shown to customers (invoice, WhatsApp, UPI).
--
-- Cost line amounts are PER PIECE. An item's making_cost = qty × Σ(line amounts),
-- so changing the quantity rescales the cost without editing the lines.

-- Default cost lines per garment, copied onto new order items (editable per order).
CREATE TABLE IF NOT EXISTS garment_cost_defaults (
  id TEXT PRIMARY KEY,
  template_id TEXT NOT NULL REFERENCES garment_templates(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN ('labour', 'fabric', 'material', 'other')),
  label TEXT NOT NULL,
  amount REAL NOT NULL CHECK (amount >= 0),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_garment_cost_defaults_template ON garment_cost_defaults(template_id);

-- Actual cost lines for one order item.
CREATE TABLE IF NOT EXISTS order_item_costs (
  id TEXT PRIMARY KEY,
  order_item_id TEXT NOT NULL REFERENCES order_items(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN ('labour', 'fabric', 'material', 'other')),
  label TEXT NOT NULL,
  amount REAL NOT NULL CHECK (amount >= 0),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_order_item_costs_item ON order_item_costs(order_item_id);

-- Cached totals (like order_items.amount / orders.total_amount), recomputed on every write.
ALTER TABLE order_items ADD COLUMN making_cost REAL NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN making_cost REAL NOT NULL DEFAULT 0;
