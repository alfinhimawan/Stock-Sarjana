-- Up Migration
CREATE OR REPLACE VIEW v_daily_usage_unified AS
WITH app_daily AS (
  SELECT
    so.usage_date AS tanggal,
    SUM(soi.quantity) AS pemakaian_ayam
  FROM stock_out so
  INNER JOIN stock_out_items soi ON soi.stock_out_id = so.id
  WHERE so.is_dummy = false
  GROUP BY so.usage_date
),
ds_daily AS (
  SELECT
    tanggal,
    pemakaian_ayam
  FROM ds_pemakaian_ayam_harian
)
SELECT
  COALESCE(app.tanggal, ds.tanggal) AS tanggal,
  COALESCE(app.pemakaian_ayam, ds.pemakaian_ayam)::INTEGER AS pemakaian_ayam,
  CASE
    WHEN app.tanggal IS NOT NULL THEN 'aplikasi'
    ELSE 'data_science'
  END AS sumber
FROM app_daily app
FULL OUTER JOIN ds_daily ds ON app.tanggal = ds.tanggal;

-- Down Migration
DROP VIEW IF EXISTS v_daily_usage_unified;
