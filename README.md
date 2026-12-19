# KasirKu — Aplikasi Point of Sales (POS) Fullstack

Aplikasi Point of Sales (Kasir) modern berbasis **React.js + Vite + Tailwind CSS + Vercel Serverless Functions (`/api/*`) + Supabase Postgres**.

## Fitur Utama

- **Login & Autentikasi JWT**: Login dengan username atau email, password ter-hash dengan `bcryptjs`, proteksi endpoint berdasarkan role (`admin` dan `kasir`).
- **Dashboard Penjualan**: Omzet hari ini, jumlah transaksi, produk aktif, peringatan stok menipis, grafik penjualan 7 hari terakhir, breakdown metode pembayaran, dan daftar transaksi terbaru.
- **Kasir (POS) & Cetak Struk**: Pencarian produk cepat (dukung scan barcode/SKU + Enter), filter kategori, keranjang interaktif, diskon, pajak otomatis, metode pembayaran (`Tunai`, `QRIS`, `Debit`, `Transfer`), hitung kembalian otomatis, dan **cetak struk thermal 58mm / 80mm**.
- **Katalog Produk & Upload Massal**:
  - CRUD produk dan kategori lengkap
  - Upload foto produk (Supabase Storage bucket `product-images` dengan fallback otomatis ke Data URL)
  - **Upload katalog massal Excel (`.xlsx`/`.xls`) atau CSV (`.csv`)** lengkap dengan download template dan preview validasi sebelum impor
  - Export katalog ke `.xlsx`
- **Riwayat Transaksi**: Filter tanggal, metode pembayaran, status (`completed` / `voided`), cetak ulang struk, serta fitur **Void / Batal Transaksi** (mengembalikan stok produk secara atomik lewat Postgres RPC).
- **Manajemen User (Admin)**: CRUD akun `admin` & `kasir`, aktif/nonaktifkan akun, dan reset password.
- **Pengaturan Toko & Struk (Admin)**: Nama toko, alamat, nomor telepon, pajak default, simbol mata uang, dan footer struk dengan live preview.

---

## Struktur Proyek

```text
fullstack_kasir/
├── api/                        # Vercel Serverless Functions (REST API)
│   ├── _lib/
│   │   ├── auth.js             # JWT & middleware requireAuth
│   │   ├── http.js             # CORS, parser, error handler
│   │   └── supabase.js         # Supabase client (service role)
│   ├── auth/
│   │   ├── login.js            # POST /api/auth/login
│   │   ├── logout.js           # POST /api/auth/logout
│   │   └── me.js               # GET  /api/auth/me
│   ├── categories/
│   │   ├── index.js            # GET, POST /api/categories
│   │   └── [id].js             # GET, PUT, PATCH, DELETE /api/categories/:id
│   ├── dashboard/
│   │   └── summary.js          # GET  /api/dashboard/summary
│   ├── products/
│   │   ├── index.js            # GET, POST /api/products
│   │   ├── [id].js             # GET, PUT, PATCH, DELETE /api/products/:id
│   │   ├── bulk.js             # POST /api/products/bulk
│   │   └── upload-image.js     # POST /api/products/upload-image
│   ├── settings/
│   │   └── index.js            # GET, PUT /api/settings
│   ├── transactions/
│   │   ├── index.js            # GET, POST /api/transactions
│   │   └── [id].js             # GET, PUT, PATCH, DELETE /api/transactions/:id
│   ├── users/
│   │   ├── index.js            # GET, POST /api/users
│   │   └── [id].js             # GET, PUT, PATCH, DELETE /api/users/:id
│   └── health.js               # GET  /api/health
├── supabase/
│   ├── schema.sql              # Skema tabel, index, RLS, & atomic RPC functions
│   └── seed.sql                # Data awal (admin, kasir, kategori, produk contoh)
├── src/                        # Frontend React.js + Vite + Tailwind CSS
├── .env.example
├── vercel.json
└── vite.config.js              # Termasuk dev middleware untuk menjalankan /api/* lokal
```

---

## Panduan Setup

### 1. Siapkan Database Supabase Postgres
1. Buat project baru di [Supabase](https://supabase.com/).
2. Buka **SQL Editor** di dashboard Supabase.
3. Jalankan seluruh isi file [`supabase/schema.sql`](supabase/schema.sql).
4. Jalankan seluruh isi file [`supabase/seed.sql`](supabase/seed.sql).
5. *(Opsional)* Untuk menyimpan file foto produk di Supabase Storage, buat bucket **public** bernama `product-images` di menu **Storage**. (Jika belum dibuat, upload gambar tetap berfungsi dengan fallback Data URL.)

### 2. Akun Login Default (dari `seed.sql`)
| Role | Username | Password |
| :--- | :--- | :--- |
| **Admin** | `admin` | `password123` |
| **Kasir** | `kasir` | `password123` |

> Segera ubah password default melalui menu **Manajemen User** setelah login pertama kali.

### 3. Jalankan Secara Lokal
```bash
npm install
cp .env.example .env
# Isi SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, dan JWT_SECRET pada .env
npm run dev
```
Aplikasi & REST API berjalan bersama di `http://localhost:5173`.

### 4. Deploy ke Vercel
1. Push repository ini ke GitHub.
2. Import repository di [Vercel](https://vercel.com/).
3. Tambahkan **Environment Variables** di Vercel Project Settings:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `JWT_SECRET` (string acak minimal 32 karakter)
   - `SUPABASE_STORAGE_BUCKET` *(opsional, default: `product-images`)*
4. Klik **Deploy**. File `vercel.json` sudah mengatur routing `/api/*` dan SPA fallback React secara otomatis.

---

## Daftar Endpoint REST API

| Method | Endpoint | Hak Akses | Deskripsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Publik | Cek status API, env, dan koneksi Supabase |
| `POST` | `/api/auth/login` | Publik | Login & dapatkan JWT token |
| `GET` | `/api/auth/me` | Login | Info user yang sedang login |
| `POST` | `/api/auth/logout` | Publik | Logout sesi |
| `GET` | `/api/dashboard/summary` | Login | Ringkasan KPI, grafik 7 hari, stok menipis |
| `GET` | `/api/users` | Admin | List & cari user |
| `POST` | `/api/users` | Admin | Tambah user baru |
| `GET` | `/api/users/:id` | Admin | Detail user |
| `PUT` / `PATCH` | `/api/users/:id` | Admin | Update user / reset password / toggle aktif |
| `DELETE` | `/api/users/:id` | Admin | Hapus user |
| `GET` | `/api/categories` | Login | List kategori + jumlah produk |
| `POST` | `/api/categories` | Admin | Tambah kategori |
| `PUT` / `PATCH` | `/api/categories/:id` | Admin | Update kategori |
| `DELETE` | `/api/categories/:id` | Admin | Hapus kategori |
| `GET` | `/api/products` | Login | List produk (filter `search`, `category_id`, `active`, `low_stock`) |
| `POST` | `/api/products` | Admin | Tambah produk baru |
| `GET` | `/api/products/:id` | Login | Detail produk |
| `PUT` / `PATCH` | `/api/products/:id` | Admin | Update produk |
| `DELETE` | `/api/products/:id` | Admin | Hapus produk |
| `POST` | `/api/products/bulk` | Admin | Impor massal katalog produk (upsert by SKU) |
| `POST` | `/api/products/upload-image` | Admin | Upload foto produk |
| `GET` | `/api/transactions` | Login | List transaksi (filter `search`, `status`, `payment_method`, `date_from`, `date_to`) |
| `POST` | `/api/transactions` | Login | Simpan transaksi baru (atomic stock deduction) |
| `GET` | `/api/transactions/:id` | Login | Detail transaksi + item + pengaturan toko (untuk cetak struk) |
| `PATCH` | `/api/transactions/:id` | Admin | Void/batalkan transaksi (kembalikan stok otomatis) atau update catatan |
| `DELETE` | `/api/transactions/:id` | Admin | Hapus riwayat transaksi yang sudah di-void |
| `GET` | `/api/settings` | Login | Ambil pengaturan toko & struk |
| `PUT` | `/api/settings` | Admin | Simpan pengaturan toko & struk |
