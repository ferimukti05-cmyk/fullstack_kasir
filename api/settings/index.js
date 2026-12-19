import { z } from 'zod';
import { requireAuth } from '../_lib/auth.js';
import { getSupabase } from '../_lib/supabase.js';
import { handleApiError, handleOptions, methodNotAllowed, parseJsonBody } from '../_lib/http.js';

const settingsSchema = z.object({
  store_name: z.string().trim().min(1, 'Nama toko wajib diisi.').max(120),
  store_address: z.string().trim().max(300).optional().default(''),
  store_phone: z.string().trim().max(50).optional().default(''),
  receipt_footer: z.string().trim().max(300).optional().default(''),
  tax_percent: z.coerce.number().min(0).max(100).default(0),
  currency_symbol: z.string().trim().min(1).max(10).default('Rp'),
});

export default async function handler(req, res) {
  if (handleOptions(req, res)) return;

  try {
    if (req.method === 'GET') {
      const user = await requireAuth(req, res);
      if (!user) return;

      const supabase = getSupabase();
      const { data, error } = await supabase
        .from('store_settings')
        .select('*')
        .eq('id', 1)
        .maybeSingle();

      if (error) throw error;

      return res.status(200).json({
        data: data || {
          id: 1,
          store_name: 'KasirKu Store',
          store_address: 'Jl. Merdeka No. 10, Jakarta',
          store_phone: '0812-3456-7890',
          receipt_footer: 'Terima kasih telah berbelanja!',
          tax_percent: 0,
          currency_symbol: 'Rp',
        },
      });
    }

    if (req.method === 'PUT') {
      const user = await requireAuth(req, res, { roles: ['admin'] });
      if (!user) return;

      const body = parseJsonBody(req);
      const parsed = settingsSchema.safeParse(body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Input pengaturan tidak valid.' });
      }

      const supabase = getSupabase();
      const { data, error } = await supabase
        .from('store_settings')
        .upsert({ id: 1, ...parsed.data }, { onConflict: 'id' })
        .select('*')
        .single();

      if (error) throw error;
      return res.status(200).json({ message: 'Pengaturan toko berhasil disimpan.', data });
    }

    return methodNotAllowed(res, ['GET', 'PUT']);
  } catch (err) {
    return handleApiError(res, err);
  }
}
