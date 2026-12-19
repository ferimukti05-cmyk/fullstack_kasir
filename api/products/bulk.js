import { z } from 'zod';
import { requireAuth } from '../_lib/auth.js';
import { getSupabase } from '../_lib/supabase.js';
import { handleApiError, handleOptions, methodNotAllowed, parseJsonBody } from '../_lib/http.js';

const rowSchema = z.object({
  sku: z.string().trim().min(1, 'SKU wajib diisi.').max(60),
  barcode: z.string().trim().max(80).optional().nullable(),
  name: z.string().trim().min(1, 'Nama produk wajib diisi.').max(150),
  category: z.string().trim().max(80).optional().nullable(),
  description: z.string().trim().max(500).optional().nullable(),
  cost_price: z.coerce.number().min(0).default(0),
  price: z.coerce.number().min(0),
  stock: z.coerce.number().int().min(0).default(0),
  min_stock: z.coerce.number().int().min(0).default(5),
  unit: z.string().trim().min(1).max(30).default('pcs'),
  image_url: z.string().trim().optional().nullable(),
  is_active: z.boolean().optional().default(true),
});

const bulkSchema = z.object({
  items: z.array(rowSchema).min(1, 'Minimal 1 baris produk diperlukan.').max(500, 'Maksimal 500 produk per upload.'),
});

export default async function handler(req, res) {
  if (handleOptions(req, res)) return;
  if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);

  try {
    const user = await requireAuth(req, res, { roles: ['admin'] });
    if (!user) return;

    const body = parseJsonBody(req);
    const parsed = bulkSchema.safeParse(body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Format data katalog tidak valid.',
        issues: parsed.error.issues.slice(0, 10),
      });
    }

    const supabase = getSupabase();

    // Ambil kategori yang sudah ada
    const { data: existingCategories, error: catFetchErr } = await supabase
      .from('categories')
      .select('id, name');
    if (catFetchErr) throw catFetchErr;

    const categoryMap = new Map();
    for (const c of existingCategories || []) {
      categoryMap.set(c.name.trim().toLowerCase(), c.id);
    }

    // Buat kategori baru otomatis jika belum ada
    const newCategoryNames = Array.from(
      new Set(
        parsed.data.items
          .map((item) => item.category?.trim())
          .filter((name) => name && !categoryMap.has(name.toLowerCase()))
      )
    );

    if (newCategoryNames.length > 0) {
      const { data: insertedCats, error: catInsertErr } = await supabase
        .from('categories')
        .insert(newCategoryNames.map((name) => ({ name })))
        .select('id, name');

      if (catInsertErr) throw catInsertErr;
      for (const c of insertedCats || []) {
        categoryMap.set(c.name.trim().toLowerCase(), c.id);
      }
    }

    // Deduplikasi berdasarkan SKU (baris terakhir menang jika duplikat di file)
    const skuMap = new Map();
    for (const item of parsed.data.items) {
      const sku = item.sku.toUpperCase();
      skuMap.set(sku, {
        sku,
        barcode: item.barcode || null,
        name: item.name,
        category_id: item.category ? categoryMap.get(item.category.trim().toLowerCase()) || null : null,
        description: item.description || null,
        cost_price: item.cost_price,
        price: item.price,
        stock: item.stock,
        min_stock: item.min_stock,
        unit: item.unit || 'pcs',
        image_url: item.image_url || null,
        is_active: item.is_active ?? true,
      });
    }

    const rowsToUpsert = Array.from(skuMap.values());

    const { data: upserted, error: upsertErr } = await supabase
      .from('products')
      .upsert(rowsToUpsert, { onConflict: 'sku' })
      .select('id, sku, name');

    if (upsertErr) throw upsertErr;

    return res.status(200).json({
      message: `${upserted.length} produk berhasil diimpor / diperbarui.`,
      imported_count: upserted.length,
      created_categories: newCategoryNames,
      data: upserted,
    });
  } catch (err) {
    return handleApiError(res, err);
  }
}
