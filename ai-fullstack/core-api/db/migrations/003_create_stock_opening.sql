-- Up Migration
CREATE TABLE IF NOT EXISTS stock_opening (
  id SERIAL PRIMARY KEY,
  item_id SMALLINT UNIQUE NOT NULL REFERENCES items(id),
  quantity INTEGER NOT NULL CHECK (quantity >= 0),
  effective_date DATE NOT NULL,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Down Migration
DROP TABLE IF EXISTS stock_opening;
