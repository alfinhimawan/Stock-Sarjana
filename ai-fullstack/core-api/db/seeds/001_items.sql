-- Seed 001: 6 potongan ayam resmi (nama identik dengan ds_safety_stock_parameter.nama_bahan)
INSERT INTO items (code, name, category, unit, sort_order, is_active)
VALUES
  ('dada-tulang', 'Dada Tulang', 'ayam', 'potong', 1, true),
  ('paha-atas', 'Paha Atas', 'ayam', 'potong', 2, true),
  ('paha-bawah', 'Paha Bawah', 'ayam', 'potong', 3, true),
  ('sayap', 'Sayap', 'ayam', 'potong', 4, true),
  ('menthok', 'Menthok', 'ayam', 'potong', 5, true),
  ('dada-lembut', 'Dada Lembut', 'ayam', 'potong', 6, true)
ON CONFLICT (code) DO UPDATE
SET
  name = EXCLUDED.name,
  category = EXCLUDED.category,
  unit = EXCLUDED.unit,
  sort_order = EXCLUDED.sort_order,
  is_active = EXCLUDED.is_active;
