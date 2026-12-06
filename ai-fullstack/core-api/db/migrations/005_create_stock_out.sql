-- Up Migration
CREATE TABLE IF NOT EXISTS stock_out (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usage_date DATE NOT NULL,
  shift SMALLINT NOT NULL CHECK (shift IN (1, 2)),
  note TEXT,
  is_dummy BOOLEAN NOT NULL DEFAULT false,
  created_by UUID NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS stock_out_items (
  id BIGSERIAL PRIMARY KEY,
  stock_out_id UUID NOT NULL REFERENCES stock_out(id) ON DELETE CASCADE,
  item_id SMALLINT NOT NULL REFERENCES items(id),
  quantity INTEGER NOT NULL CHECK (quantity > 0)
);

CREATE INDEX IF NOT EXISTS idx_stock_out_usage_date ON stock_out (usage_date);
CREATE INDEX IF NOT EXISTS idx_stock_out_created_at ON stock_out (created_at);
CREATE INDEX IF NOT EXISTS idx_stock_out_items_stock_out_id ON stock_out_items (stock_out_id);
CREATE INDEX IF NOT EXISTS idx_stock_out_items_item_id ON stock_out_items (item_id);

-- Down Migration
DROP TABLE IF EXISTS stock_out_items;
DROP TABLE IF EXISTS stock_out;
