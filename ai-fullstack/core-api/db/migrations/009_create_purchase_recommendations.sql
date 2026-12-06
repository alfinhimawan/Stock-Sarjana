-- Up Migration
CREATE TABLE IF NOT EXISTS purchase_recommendations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  as_of_date DATE NOT NULL,
  horizon_days SMALLINT NOT NULL CHECK (horizon_days BETWEEN 1 AND 7),
  source VARCHAR(12) NOT NULL CHECK (source IN ('forecast', 'fallback_7d')),
  predicted_usage_sum NUMERIC(10, 2) NOT NULL CHECK (predicted_usage_sum >= 0),
  safety_stock INTEGER NOT NULL CHECK (safety_stock >= 0),
  current_stock INTEGER NOT NULL CHECK (current_stock >= 0),
  recommended_qty INTEGER NOT NULL CHECK (recommended_qty >= 0),
  fallback_avg_7d NUMERIC(8, 2),
  ai_log_id UUID REFERENCES ai_request_logs(id),
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_purchase_recommendations_as_of_date
  ON purchase_recommendations (as_of_date DESC, created_at DESC);

-- Down Migration
DROP TABLE IF EXISTS purchase_recommendations;
