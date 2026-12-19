-- ============================================================
-- KasirKu POS — Seed Data Awal
-- Jalankan SETELAH supabase/schema.sql
-- Akun default:
--   Admin -> username: admin | password: password123
--   Kasir -> username: kasir | password: password123
-- Segera ganti password setelah login pertama!
-- ============================================================

INSERT INTO public.users (full_name, username, email, password_hash, role, is_active)
VALUES
  (
    'Administrator Toko',
    'admin',
    'admin@kasirku.local',
    crypt('password123', gen_salt('bf', 10)),
    'admin',
    TRUE
  ),
  (
    'Kasir Utama',
    'kasir',
    'kasir@kasirku.local',
    crypt('password123', gen_salt('bf', 10)),
    'kasir',
    TRUE
  )
ON CONFLICT (username) DO NOTHING;

INSERT INTO public.categories (name, description)
VALUES
  ('Minuman', 'Kopi, teh, jus, dan minuman kemasan'),
  ('Makanan', 'Makanan berat dan siap saji'),
  ('Snack', 'Camilan, roti, dan kue'),
  ('Sembako', 'Kebutuhan pokok sehari-hari'),
  ('Alat Tulis', 'Perlengkapan kantor dan sekolah')
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.products (sku, barcode, name, category_id, cost_price, price, stock, min_stock, unit, is_active)
SELECT
  p.sku,
  p.barcode,
  p.name,
  c.id,
  p.cost_price,
  p.price,
  p.stock,
  p.min_stock,
  p.unit,
  TRUE
FROM (
  VALUES
    ('MNM-001', '8991001000011', 'Es Kopi Susu Gula Aren', 'Minuman', 9000, 18000, 50, 10, 'cup'),
    ('MNM-002', '8991001000028', 'Matcha Latte Dingin', 'Minuman', 12000, 22000, 40, 8, 'cup'),
    ('MNM-003', '8991001000035', 'Teh Tarik Ori', 'Minuman', 7000, 15000, 60, 10, 'cup'),
    ('MNM-004', '8991001000042', 'Air Mineral 600ml', 'Minuman', 2500, 5000, 120, 20, 'botol'),
    ('MKN-001', '8992001000011', 'Nasi Goreng Spesial', 'Makanan', 14000, 25000, 35, 8, 'porsi'),
    ('MKN-002', '8992001000028', 'Mie Ayam Jamur', 'Makanan', 12000, 22000, 30, 8, 'porsi'),
    ('MKN-003', '8992001000035', 'Rice Bowl Chicken Katsu', 'Makanan', 15000, 28000, 25, 5, 'porsi'),
    ('SNK-001', '8993001000011', 'Croissant Butter', 'Snack', 10000, 20000, 20, 5, 'pcs'),
    ('SNK-002', '8993001000028', 'Kentang Goreng Crispy', 'Snack', 8000, 16000, 45, 10, 'porsi'),
    ('SNK-003', '8993001000035', 'Roti Bakar Cokelat Keju', 'Snack', 9000, 18000, 30, 6, 'porsi'),
    ('SMB-001', '8994001000011', 'Minyak Goreng 1L', 'Sembako', 15500, 19000, 40, 10, 'pcs'),
    ('SMB-002', '8994001000028', 'Gula Pasir 1kg', 'Sembako', 14000, 17500, 4, 8, 'kg')
) AS p(sku, barcode, name, category_name, cost_price, price, stock, min_stock, unit)
LEFT JOIN public.categories c ON c.name = p.category_name
ON CONFLICT (sku) DO NOTHING;

-- Catatan Storage Bucket (Opsional untuk upload gambar produk):
-- Buat bucket publik bernama "product-images" di Supabase Dashboard -> Storage.
-- Jika bucket belum dibuat, API upload gambar otomatis fallback ke data URL base64.
