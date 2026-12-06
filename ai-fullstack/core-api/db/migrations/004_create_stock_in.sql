-- Up Migration
CREATE TABLE IF NOT EXISTS stock_in (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_date DATE NOT NULL,
  supplier_name VARCHAR(100),
  source VARCHAR(12) NOT NULL CHECK (source IN ('manual', 'scan_nota')),
  ai_log_id UUID NULL,
  note TEXT,
  is_dummy BOOLEAN NOT NULL DEFAULT false,
  created_by UUID NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS stock_in_items (
  id BIGSERIAL PRIMARY KEY,
  stock_in_id UUID NOT NULL REFERENCES stock_in(id) ON DELETE CASCADE,
  item_id SMALLINT NOT NULL REFERENCES items(id),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  total_price NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (total_price >= 0)
);

CREATE INDEX IF NOT EXISTS idx_stock_in_entry_date ON stock_in (entry_date);
CREATE INDEX IF NOT EXISTS idx_stock_in_created_at ON stock_in (created_at);
CREATE INDEX IF NOT EXISTS idx_stock_in_items_stock_in_id ON stock_in_items (stock_in_id);
CREATE INDEX IF NOT EXISTS idx_stock_in_items_item_id ON stock_in_items (item_id);

-- Down Migration
DROP TABLE IF EXISTS stock_in_items;
DROP TABLE IF EXISTS stock_in;
