-- When an order was handed over (drives the dashboard's "Orders Closed").
-- Existing delivered orders get their last update time as the best available guess.
ALTER TABLE orders ADD COLUMN delivered_at INTEGER;
UPDATE orders SET delivered_at = updated_at WHERE status = 'delivered';
CREATE INDEX IF NOT EXISTS idx_orders_delivered_at ON orders(delivered_at);
