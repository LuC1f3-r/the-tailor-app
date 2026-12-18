-- Adds Card and Bank transfer as payment methods.
-- SQLite can't alter a CHECK constraint, so the table is rebuilt and rows copied across.
-- Nothing references payments(id), so dropping the old table is safe with foreign keys on.

CREATE TABLE payments_new (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  amount REAL NOT NULL,
  method TEXT NOT NULL CHECK (method IN ('cash', 'upi', 'card', 'bank')),
  upi_ref TEXT,          -- reference for any non-cash method (UPI txn id, card slip, bank UTR)
  paid_at INTEGER NOT NULL,
  note TEXT,
  created_at INTEGER NOT NULL
);

INSERT INTO payments_new (id, order_id, amount, method, upi_ref, paid_at, note, created_at)
  SELECT id, order_id, amount, method, upi_ref, paid_at, note, created_at FROM payments;

DROP TABLE payments;
ALTER TABLE payments_new RENAME TO payments;

CREATE INDEX IF NOT EXISTS idx_payments_order ON payments(order_id);
CREATE INDEX IF NOT EXISTS idx_payments_paid_at ON payments(paid_at);
