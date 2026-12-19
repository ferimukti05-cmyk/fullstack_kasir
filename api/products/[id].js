import { z } from 'zod';
import { requireAuth } from '../_lib/auth.js';
import { getSupabase } from '../_lib/supabase.js';
import { handleApiError, handleOptions, isUuid, methodNotAllowed, parseJsonBody } from '../_lib/http.js';

const updateProductSchema = z.object({
  sku: z.string().trim().min(1).max(60).optional(),
  barcode: z.string().trim().max(80).optional().nullable(),
  name: z.string().trim().min(1).max(150).optional(),
  category_id: z.string().trim().optional().nullable(),
  description: z.string().trim().max(500).optional().nullable(),
  cost_price: z.coerce.number().min(0).optional(),
  price: z.coerce.number().min(0).optional(),
  stock: z.coerce.number().int().min(0).optional(),
  min_stock: z.coerce.number().int().min(0).optional(),
  unit: z.string().trim().min(1).max(30).optional(),
  image_url: z.string().trim().optional().nullable(),
  is_active: z.boolean().optional(),
});

export default async function handler(req, res) {
  if (handleOptions(req, res)) return;

  try {
    const id = req.query?.id;
    if (!isUuid(id)) {
      return res.status(400).json({ error: 'ID produk tidak valid.' });
    }

    const supabase = getSupabase();

    if (req.method === 'GET') {
      const user = await requireAuth(req, res);
      if (!user) return;

      const { data, error } = await supabase
        .from('products')
        .select('*, categories(id, name)')
        .eq('id', id)
        .maybeSingle();

      if (error) throw error;
      if (!data) return res.status(404).json({ error: 'Produk tidak ditemukan.' });

      return res.status(200).json({
        data: { ...data, category_name: data.categories?.name || 'Tanpa Kategori' },
      });
    }

    if (req.method === 'PUT' || req.method === 'PATCH') {
      const user = await requireAuth(req, res, { roles: ['admin'] });
      if (!user) return;

      const body = parseJsonBody(req);
      const parsed = updateProductSchema.safeParse(body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Input update produk tidak valid.' });
      }

      const updates = { ...parsed.data };
      if (updates.sku !== undefined) updates.sku = updates.sku.toUpperCase();
      if (updates.category_id !== undefined) {
        updates.category_id = updates.category_id && isUuid(updates.category_id) ? updates.category_id : null;
      }
      if (Object.keys(updates).length === 0) {
        return res.status(400).json({ error: 'Tidak ada perubahan yang dikirim.' });
      }

      const { data, error } = await supabase
        .from('products')
        .update(updates)
        .eq('id', id)
        .select('*, categories(id, name)')
        .maybeSingle();

      if (error) throw error;
      if (!data) return res.status(404).json({ error: 'Produk tidak ditemukan.' });

      return res.status(200).json({
        message: 'Produk berhasil diperbarui.',
        data: { ...data, category_name: data.categories?.name || 'Tanpa Kategori' },
      });
    }

    if (req.method === 'DELETE') {
      const user = await requireAuth(req, res, { roles: ['admin'] });
      if (!user) return;

      const { data, error } = await supabase
        .from('products')
        .delete()
        .eq('id', id)
        .select('id, name, sku')
        .maybeSingle();

      if (error) throw error;
      if (!data) return res.status(404).json({ error: 'Produk tidak ditemukan.' });

      return res.status(200).json({
        message: `Produk "${data.name}" berhasil dihapus.`,
        data,
      });
    }

    return methodNotAllowed(res, ['GET', 'PUT', 'PATCH', 'DELETE']);
  } catch (err) {
    return handleApiError(res, err);
  }
}
