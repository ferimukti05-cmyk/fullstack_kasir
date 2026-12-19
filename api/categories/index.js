import { z } from 'zod';
import { requireAuth } from '../_lib/auth.js';
import { getSupabase } from '../_lib/supabase.js';
import { handleApiError, handleOptions, methodNotAllowed, parseJsonBody } from '../_lib/http.js';

const categorySchema = z.object({
  name: z.string().trim().min(1, 'Nama kategori wajib diisi.').max(80),
  description: z.string().trim().max(240).optional().nullable(),
});

export default async function handler(req, res) {
  if (handleOptions(req, res)) return;

  try {
    if (req.method === 'GET') {
      const user = await requireAuth(req, res);
      if (!user) return;

      const supabase = getSupabase();
      const { data, error } = await supabase
        .from('categories')
        .select('*, products(count)')
        .order('name', { ascending: true });

      if (error) throw error;

      const formatted = (data || []).map((cat) => ({
        id: cat.id,
        name: cat.name,
        description: cat.description,
        product_count: cat.products?.[0]?.count ?? 0,
        created_at: cat.created_at,
        updated_at: cat.updated_at,
      }));

      return res.status(200).json({ data: formatted });
    }

    if (req.method === 'POST') {
      const user = await requireAuth(req, res, { roles: ['admin'] });
      if (!user) return;

      const body = parseJsonBody(req);
      const parsed = categorySchema.safeParse(body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Input kategori tidak valid.' });
      }

      const supabase = getSupabase();
      const { data, error } = await supabase
        .from('categories')
        .insert({
          name: parsed.data.name,
          description: parsed.data.description || null,
        })
        .select('*')
        .single();

      if (error) throw error;
      return res.status(201).json({ message: 'Kategori berhasil ditambahkan.', data });
    }

    return methodNotAllowed(res, ['GET', 'POST']);
  } catch (err) {
    return handleApiError(res, err);
  }
}
