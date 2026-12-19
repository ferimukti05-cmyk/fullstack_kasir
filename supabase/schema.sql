-- ============================================================
-- KasirKu POS — Supabase Postgres Schema
-- Jalankan file ini di Supabase Dashboard -> SQL Editor
-- ============================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Helper trigger untuk updated_at otomatis
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- 2. Tabel Users (Login & User Management)
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  username TEXT NOT NULL UNIQUE,
  email TEXT UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'kasir' CHECK (role IN ('admin', 'kasir')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_username ON public.users (LOWER(username));
CREATE INDEX IF NOT EXISTS idx_users_role ON public.users (role);

DROP TRIGGER IF EXISTS trg_users_updated_at ON public.users;
CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. Tabel Store Settings (Info Toko & Struk)
CREATE TABLE IF NOT EXISTS public.store_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  store_name TEXT NOT NULL DEFAULT 'KasirKu Store',
  store_address TEXT NOT NULL DEFAULT 'Jl. Merdeka No. 10, Jakarta',
  store_phone TEXT NOT NULL DEFAULT '0812-3456-7890',
  receipt_footer TEXT NOT NULL DEFAULT 'Terima kasih telah berbelanja! Barang yang sudah dibeli tidak dapat ditukar.',
  tax_percent NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (tax_percent >= 0 AND tax_percent <= 100),
  currency_symbol TEXT NOT NULL DEFAULT 'Rp',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_store_settings_updated_at ON public.store_settings;
CREATE TRIGGER trg_store_settings_updated_at
  BEFORE UPDATE ON public.store_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.store_settings (id) VALUES (1)
ON CONFLICT (id) DO NOTHING;

-- 4. Tabel Categories
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_categories_updated_at ON public.categories;
CREATE TRIGGER trg_categories_updated_at
  BEFORE UPDATE ON public.categories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 5. Tabel Products (Katalog Produk)
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sku TEXT NOT NULL UNIQUE,
  barcode TEXT,
  name TEXT NOT NULL,
  category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  description TEXT,
  cost_price NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
  price NUMERIC(14,2) NOT NULL CHECK (price >= 0),
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  min_stock INTEGER NOT NULL DEFAULT 5 CHECK (min_stock >= 0),
  unit TEXT NOT NULL DEFAULT 'pcs',
  image_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_products_sku ON public.products (UPPER(sku));
CREATE INDEX IF NOT EXISTS idx_products_name ON public.products (name);
CREATE INDEX IF NOT EXISTS idx_products_category_id ON public.products (category_id);
CREATE INDEX IF NOT EXISTS idx_products_is_active ON public.products (is_active);

DROP TRIGGER IF EXISTS trg_products_updated_at ON public.products;
CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 6. Tabel Transactions (Header Transaksi)
CREATE TABLE IF NOT EXISTS public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number TEXT NOT NULL UNIQUE,
  cashier_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  cashier_name TEXT NOT NULL,
  customer_name TEXT DEFAULT 'Umum',
  subtotal NUMERIC(14,2) NOT NULL CHECK (subtotal >= 0),
  discount_amount NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  tax_percent NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (tax_percent >= 0),
  tax_amount NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
  total_amount NUMERIC(14,2) NOT NULL CHECK (total_amount >= 0),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'qris', 'debit', 'transfer')),
  amount_paid NUMERIC(14,2) NOT NULL CHECK (amount_paid >= 0),
  change_amount NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (change_amount >= 0),
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'voided')),
  notes TEXT,
  voided_at TIMESTAMPTZ,
  voided_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_transactions_created_at ON public.transactions (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_cashier_id ON public.transactions (cashier_id);
CREATE INDEX IF NOT EXISTS idx_transactions_status ON public.transactions (status);
CREATE INDEX IF NOT EXISTS idx_transactions_payment_method ON public.transactions (payment_method);

-- 7. Tabel Transaction Items (Detail Item per Transaksi)
CREATE TABLE IF NOT EXISTS public.transaction_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id UUID NOT NULL REFERENCES public.transactions(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  product_sku TEXT NOT NULL,
  product_name TEXT NOT NULL,
  unit TEXT NOT NULL DEFAULT 'pcs',
  unit_price NUMERIC(14,2) NOT NULL CHECK (unit_price >= 0),
  cost_price NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  line_total NUMERIC(14,2) NOT NULL CHECK (line_total >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_transaction_items_tx_id ON public.transaction_items (transaction_id);
CREATE INDEX IF NOT EXISTS idx_transaction_items_product_id ON public.transaction_items (product_id);

-- 8. Row Level Security (RLS)
-- API serverless Vercel menggunakan SUPABASE_SERVICE_ROLE_KEY yang memiliki akses penuh.
-- Aktifkan RLS tanpa policy publik agar tabel aman dari akses anon langsung.
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transaction_items ENABLE ROW LEVEL SECURITY;

-- 9. Sequence untuk nomor invoice harian
CREATE SEQUENCE IF NOT EXISTS public.invoice_seq START 1;

-- 10. Atomic RPC: Buat Transaksi POS (validasi & potong stok atomik)
CREATE OR REPLACE FUNCTION public.create_pos_transaction(
  p_cashier_id UUID,
  p_cashier_name TEXT,
  p_customer_name TEXT,
  p_payment_method TEXT,
  p_amount_paid NUMERIC,
  p_discount_amount NUMERIC DEFAULT 0,
  p_tax_percent NUMERIC DEFAULT NULL,
  p_notes TEXT DEFAULT NULL,
  p_items JSONB DEFAULT '[]'::JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_tx_id UUID;
  v_invoice TEXT;
  v_item JSONB;
  v_product RECORD;
  v_qty INTEGER;
  v_subtotal NUMERIC(14,2) := 0;
  v_discount NUMERIC(14,2) := GREATEST(COALESCE(p_discount_amount, 0), 0);
  v_tax_pct NUMERIC(5,2);
  v_tax_amt NUMERIC(14,2) := 0;
  v_total NUMERIC(14,2) := 0;
  v_change NUMERIC(14,2) := 0;
  v_items_payload JSONB := '[]'::JSONB;
  v_result JSONB;
BEGIN
  IF p_items IS NULL OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Keranjang transaksi tidak boleh kosong.';
  END IF;

  IF p_payment_method NOT IN ('cash', 'qris', 'debit', 'transfer') THEN
    RAISE EXCEPTION 'Metode pembayaran tidak valid.';
  END IF;

  IF p_tax_percent IS NULL THEN
    SELECT tax_percent INTO v_tax_pct FROM public.store_settings WHERE id = 1;
    v_tax_pct := COALESCE(v_tax_pct, 0);
  ELSE
    v_tax_pct := GREATEST(LEAST(p_tax_percent, 100), 0);
  END IF;

  -- Lock & validasi setiap produk untuk mencegah race condition stok
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := COALESCE((v_item->>'quantity')::INTEGER, 0);
    IF v_qty <= 0 THEN
      RAISE EXCEPTION 'Jumlah produk harus lebih dari 0.';
    END IF;

    SELECT * INTO v_product
    FROM public.products
    WHERE id = (v_item->>'product_id')::UUID
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Produk dengan ID % tidak ditemukan.', v_item->>'product_id';
    END IF;

    IF NOT v_product.is_active THEN
      RAISE EXCEPTION 'Produk "%" sedang tidak aktif.', v_product.name;
    END IF;

    IF v_product.stock < v_qty THEN
      RAISE EXCEPTION 'Stok "%" tidak mencukupi (tersedia: %, diminta: %).', v_product.name, v_product.stock, v_qty;
    END IF;

    UPDATE public.products
    SET stock = stock - v_qty
    WHERE id = v_product.id;

    v_subtotal := v_subtotal + (v_product.price * v_qty);
    v_items_payload := v_items_payload || jsonb_build_object(
      'product_id', v_product.id,
      'product_sku', v_product.sku,
      'product_name', v_product.name,
      'unit', v_product.unit,
      'unit_price', v_product.price,
      'cost_price', v_product.cost_price,
      'quantity', v_qty,
      'line_total', v_product.price * v_qty
    );
  END LOOP;

  IF v_discount > v_subtotal THEN
    v_discount := v_subtotal;
  END IF;

  v_tax_amt := ROUND(((v_subtotal - v_discount) * v_tax_pct) / 100.0, 2);
  v_total := (v_subtotal - v_discount) + v_tax_amt;

  IF p_payment_method = 'cash' AND COALESCE(p_amount_paid, 0) < v_total THEN
    RAISE EXCEPTION 'Nominal bayar kurang dari total belanja (total: %, dibayar: %).', v_total, COALESCE(p_amount_paid, 0);
  END IF;

  IF p_payment_method = 'cash' THEN
    v_change := GREATEST(COALESCE(p_amount_paid, 0) - v_total, 0);
  ELSE
    v_change := 0;
  END IF;

  v_invoice := 'INV-' || TO_CHAR(NOW() AT TIME ZONE 'Asia/Jakarta', 'YYYYMMDD') || '-' || LPAD(nextval('public.invoice_seq')::TEXT, 4, '0');

  INSERT INTO public.transactions (
    invoice_number,
    cashier_id,
    cashier_name,
    customer_name,
    subtotal,
    discount_amount,
    tax_percent,
    tax_amount,
    total_amount,
    payment_method,
    amount_paid,
    change_amount,
    status,
    notes
  )
  VALUES (
    v_invoice,
    p_cashier_id,
    COALESCE(NULLIF(p_cashier_name, ''), 'Kasir'),
    COALESCE(NULLIF(TRIM(p_customer_name), ''), 'Umum'),
    v_subtotal,
    v_discount,
    v_tax_pct,
    v_tax_amt,
    v_total,
    p_payment_method,
    CASE WHEN p_payment_method = 'cash' THEN p_amount_paid ELSE v_total END,
    v_change,
    'completed',
    p_notes
  )
  RETURNING id INTO v_tx_id;

  INSERT INTO public.transaction_items (
    transaction_id,
    product_id,
    product_sku,
    product_name,
    unit,
    unit_price,
    cost_price,
    quantity,
    line_total
  )
  SELECT
    v_tx_id,
    (elem->>'product_id')::UUID,
    elem->>'product_sku',
    elem->>'product_name',
    elem->>'unit',
    (elem->>'unit_price')::NUMERIC,
    (elem->>'cost_price')::NUMERIC,
    (elem->>'quantity')::INTEGER,
    (elem->>'line_total')::NUMERIC
  FROM jsonb_array_elements(v_items_payload) AS elem;

  SELECT jsonb_build_object(
    'transaction', to_jsonb(t),
    'items', COALESCE((
      SELECT jsonb_agg(to_jsonb(ti) ORDER BY ti.created_at ASC)
      FROM public.transaction_items ti
      WHERE ti.transaction_id = t.id
    ), '[]'::JSONB)
  )
  INTO v_result
  FROM public.transactions t
  WHERE t.id = v_tx_id;

  RETURN v_result;
END;
$$;

-- 11. Atomic RPC: Void / Batalkan Transaksi (kembalikan stok)
CREATE OR REPLACE FUNCTION public.void_pos_transaction(
  p_transaction_id UUID,
  p_voided_by UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_tx RECORD;
  v_item RECORD;
BEGIN
  SELECT * INTO v_tx
  FROM public.transactions
  WHERE id = p_transaction_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Transaksi tidak ditemukan.';
  END IF;

  IF v_tx.status = 'voided' THEN
    RAISE EXCEPTION 'Transaksi ini sudah dibatalkan sebelumnya.';
  END IF;

  FOR v_item IN
    SELECT product_id, quantity
    FROM public.transaction_items
    WHERE transaction_id = p_transaction_id
  LOOP
    IF v_item.product_id IS NOT NULL THEN
      UPDATE public.products
      SET stock = stock + v_item.quantity
      WHERE id = v_item.product_id;
    END IF;
  END LOOP;

  UPDATE public.transactions
  SET status = 'voided',
      voided_at = NOW(),
      voided_by = p_voided_by
  WHERE id = p_transaction_id
  RETURNING * INTO v_tx;

  RETURN to_jsonb(v_tx);
END;
$$;
