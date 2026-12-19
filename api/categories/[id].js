import { z } from 'zod';
import { requireAuth } from '../_lib/auth.js';
import { getSupabase } from '../_lib/supabase.js';
import { handleApiError, handleOptions, isUuid, methodNotAllowed, parseJsonBody } from '../_lib/http.js';

const updateCategorySchema = z.object({
  name: z.string().trim().min(1, 'Nama kategori wajib diisi.').max(80),
  description: z.string().trim().max(240).optional().nullable(),
});

export default async function handler(req, res) {
  if (handleOptions(req, res)) return;

  try {
    const id = req.query?.id;
    if (!isUuid(id)) {
      return res.status(400).json({ error: 'ID kategori tidak valid.' });
    }

    const supabase = getSupabase();

    if (req.method === 'GET') {
      const user = await requireAuth(req, res);
      if (!user) return;

      const { data, error } = await supabase
        .from('categories')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (error) throw error;
      if (!data) return res.status(404).json({ error: 'Kategori tidak ditemukan.' });
      return res.status(200).json({ data });
    }

    if (req.method === 'PUT' || req.method === 'PATCH') {
      const user = await requireAuth(req, res, { roles: ['admin'] });
      if (!user) return;

      const body = parseJsonBody(req);
      const parsed = updateCategorySchema.safeParse(body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Input kategori tidak valid.' });
      }

      const { data, error } = await supabase
        .from('categories')
        .update({
          name: parsed.data.name,
          description: parsed.data.description || null,
        })
        .eq('id', id)
        .select('*')
        .maybeSingle();

      if (error) throw error;
      if (!data) return res.status(404).json({ error: 'Kategori tidak ditemukan.' });
      return res.status(200).json({ message: 'Kategori berhasil diperbarui.', data });
    }

    if (req.method === 'DELETE') {
      const user = await requireAuth(req, res, { roles: ['admin'] });
      if (!user) return;

      const { data, error } = await supabase
        .from('categories')
        .delete()
        .eq('id', id)
        .select('id, name')
        .maybeSingle();

      if (error) throw error;
      if (!data) return res.status(404).json({ error: 'Kategori tidak ditemukan.' });
      return res.status(200).json({ message: `Kategori "${data.name}" berhasil dihapus.`, data });
    }

    return methodNotAllowed(res, ['GET', 'PUT', 'PATCH', 'DELETE']);
  } catch (err) {
    return handleApiError(res, err);
  }
}
