-- Up Migration
CREATE TABLE IF NOT EXISTS ai_request_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  feature VARCHAR(14) NOT NULL CHECK (feature IN ('forecast', 'receipt_scan')),
  status VARCHAR(16) NOT NULL CHECK (
    status IN ('success', 'timeout', 'quota_exceeded', 'unavailable', 'invalid_response', 'unreadable')
  ),
  latency_ms INTEGER,
  model_name VARCHAR(60),
  model_version VARCHAR(40),
  request_meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  response_payload JSONB,
  error_code VARCHAR(40),
  error_message TEXT,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ai_request_logs_feature_created_at
  ON ai_request_logs (feature, created_at DESC);

ALTER TABLE stock_in
  ADD CONSTRAINT fk_stock_in_ai_log
  FOREIGN KEY (ai_log_id) REFERENCES ai_request_logs(id);

-- Down Migration
ALTER TABLE stock_in DROP CONSTRAINT IF EXISTS fk_stock_in_ai_log;
DROP TABLE IF EXISTS ai_request_logs;
