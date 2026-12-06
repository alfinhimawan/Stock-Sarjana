-- Seed 002: Ambang batas stok minimum default dari ds_safety_stock_parameter
-- 1 baris total (100) + 6 baris per potongan (23, 22, 23, 21, 13, 10)
-- Membutuhkan UNIQUE NULLS NOT DISTINCT (scope, item_id) dari migrasi 007 agar idempotent.

INSERT INTO stock_thresholds (scope, item_id, min_stock, ds_default_value, source)
SELECT
  'total',
  NULL,
  dsp.safety_stock_rekomendasi,
  dsp.safety_stock_rekomendasi,
  'ds_default'
FROM ds_safety_stock_parameter dsp
WHERE dsp.nama_bahan = 'Semua Potongan Ayam (Total)'
  AND dsp.tingkat = 'total_agregat'
ON CONFLICT (scope, item_id) DO UPDATE
SET
  ds_default_value = EXCLUDED.ds_default_value,
  min_stock = CASE
    WHEN stock_thresholds.source = 'ds_default' THEN EXCLUDED.ds_default_value
    ELSE stock_thresholds.min_stock
  END,
  updated_at = now();

INSERT INTO stock_thresholds (scope, item_id, min_stock, ds_default_value, source)
SELECT
  'item',
  i.id,
  dsp.safety_stock_rekomendasi,
  dsp.safety_stock_rekomendasi,
  'ds_default'
FROM items i
INNER JOIN ds_safety_stock_parameter dsp
  ON dsp.nama_bahan = i.name
 AND dsp.tingkat = 'per_potongan'
ON CONFLICT (scope, item_id) DO UPDATE
SET
  ds_default_value = EXCLUDED.ds_default_value,
  min_stock = CASE
    WHEN stock_thresholds.source = 'ds_default' THEN EXCLUDED.ds_default_value
    ELSE stock_thresholds.min_stock
  END,
  updated_at = now();
