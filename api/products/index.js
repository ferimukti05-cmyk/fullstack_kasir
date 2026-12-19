import { z } from 'zod';
import { requireAuth } from '../_lib/auth.js';
import { getSupabase } from '../_lib/supabase.js';
import { handleApiError, handleOptions, isUuid, methodNotAllowed, parseJsonBody } from '../_lib/http.js';

const productSchema = z.object({
  sku: z.string().trim().min(1, 'SKU wajib diisi.').max(60),
  barcode: z.string().trim().max(80).optional().nullable(),
  name: z.string().trim().min(1, 'Nama produk wajib diisi.').max(150),
  category_id: z.string().trim().optional().nullable(),
  description: z.string().trim().max(500).optional().nullable(),
  cost_price: z.coerce.number().min(0, 'Harga modal tidak boleh negatif.').default(0),
  price: z.coerce.number().min(0, 'Harga jual tidak boleh negatif.'),
  stock: z.coerce.number().int().min(0, 'Stok tidak boleh negatif.').default(0),
  min_stock: z.coerce.number().int().min(0).default(5),
  unit: z.string().trim().min(1).max(30).default('pcs'),
  image_url: z.string().trim().optional().nullable(),
  is_active: z.boolean().optional().default(true),
});

export default async function handler(req, res) {
  if (handleOptions(req, res)) return;

  try {
    const supabase = getSupabase();

    if (req.method === 'GET') {
      const user = await requireAuth(req, res);
      if (!user) return;

      const search = (req.query?.search || '').trim();
      const categoryId = (req.query?.category_id || '').trim();
      const activeOnly = req.query?.active === 'true';
      const lowStockOnly = req.query?.low_stock === 'true';

      let query = supabase
        .from('products')
        .select('*, categories(id, name)')
        .order('name', { ascending: true });

      if (search) {
        query = query.or(`name.ilike.%${search}%,sku.ilike.%${search}%,barcode.ilike.%${search}%`);
      }

      if (categoryId && isUuid(categoryId)) {
        query = query.eq('category_id', categoryId);
      }

      if (activeOnly) {
        query = query.eq('is_active', true);
      }

      const { data, error } = await query;
      if (error) throw error;

      let result = (data || []).map((item) => ({
        ...item,
        category_name: item.categories?.name || 'Tanpa Kategori',
      }));

      if (lowStockOnly) {
        result = result.filter((item) => Number(item.stock) <= Number(item.min_stock));
      }

      return res.status(200).json({ data: result });
    }

    if (req.method === 'POST') {
      const user = await requireAuth(req, res, { roles: ['admin'] });
      if (!user) return;

      const body = parseJsonBody(req);
      const parsed = productSchema.safeParse(body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Input produk tidak valid.' });
      }

      const payload = {
        sku: parsed.data.sku.toUpperCase(),
        barcode: parsed.data.barcode || null,
        name: parsed.data.name,
        category_id: parsed.data.category_id && isUuid(parsed.data.category_id) ? parsed.data.category_id : null,
        description: parsed.data.description || null,
        cost_price: parsed.data.cost_price,
        price: parsed.data.price,
        stock: parsed.data.stock,
        min_stock: parsed.data.min_stock,
        unit: parsed.data.unit,
        image_url: parsed.data.image_url || null,
        is_active: parsed.data.is_active,
      };

      const { data, error } = await supabase
        .from('products')
        .insert(payload)
        .select('*, categories(id, name)')
        .single();

      if (error) throw error;

      return res.status(201).json({
        message: 'Produk berhasil ditambahkan.',
        data: {
          ...data,
          category_name: data.categories?.name || 'Tanpa Kategori',
        },
      });
    }

    return methodNotAllowed(res, ['GET', 'POST']);
  } catch (err) {
    return handleApiError(res, err);
  }
}
