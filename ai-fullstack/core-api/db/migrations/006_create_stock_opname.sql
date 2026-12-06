-- Up Migration
CREATE TABLE IF NOT EXISTS stock_opname (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id UUID NOT NULL,
  item_id SMALLINT NOT NULL REFERENCES items(id),
  opname_date DATE NOT NULL,
  system_stock INTEGER NOT NULL,
  physical_stock INTEGER NOT NULL CHECK (physical_stock >= 0),
  difference INTEGER NOT NULL,
  status VARCHAR(14) NOT NULL CHECK (status IN ('balance', 'tidak_balance')),
  note TEXT,
  created_by UUID NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_stock_opname_batch_id ON stock_opname (batch_id);
CREATE INDEX IF NOT EXISTS idx_stock_opname_opname_date ON stock_opname (opname_date);

-- Down Migration
DROP TABLE IF EXISTS stock_opname;
