-- Up Migration
CREATE TABLE IF NOT EXISTS stock_thresholds (
  id SERIAL PRIMARY KEY,
  scope VARCHAR(5) NOT NULL CHECK (scope IN ('total', 'item')),
  item_id SMALLINT NULL REFERENCES items(id),
  min_stock INTEGER NOT NULL CHECK (min_stock >= 0),
  ds_default_value INTEGER NOT NULL CHECK (ds_default_value >= 0),
  source VARCHAR(10) NOT NULL CHECK (source IN ('ds_default', 'manual')),
  updated_by UUID REFERENCES users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_stock_thresholds_scope_item UNIQUE NULLS NOT DISTINCT (scope, item_id),
  CONSTRAINT chk_stock_thresholds_scope_item CHECK (
    (scope = 'total' AND item_id IS NULL) OR (scope = 'item' AND item_id IS NOT NULL)
  )
);

-- Down Migration
DROP TABLE IF EXISTS stock_thresholds;
