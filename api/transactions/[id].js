import { z } from 'zod';
import { requireAuth } from '../_lib/auth.js';
import { getSupabase } from '../_lib/supabase.js';
import { handleApiError, handleOptions, isUuid, methodNotAllowed, parseJsonBody } from '../_lib/http.js';

const patchTxSchema = z.object({
  action: z.enum(['void']).optional(),
  notes: z.string().trim().max(300).optional().nullable(),
});

export default async function handler(req, res) {
  if (handleOptions(req, res)) return;

  try {
    const id = req.query?.id;
    if (!isUuid(id)) {
      return res.status(400).json({ error: 'ID transaksi tidak valid.' });
    }

    const supabase = getSupabase();

    if (req.method === 'GET') {
      const user = await requireAuth(req, res);
      if (!user) return;

      const [txRes, itemsRes, settingsRes] = await Promise.all([
        supabase.from('transactions').select('*').eq('id', id).maybeSingle(),
        supabase.from('transaction_items').select('*').eq('transaction_id', id).order('created_at', { ascending: true }),
        supabase.from('store_settings').select('*').eq('id', 1).maybeSingle(),
      ]);

      if (txRes.error) throw txRes.error;
      if (itemsRes.error) throw itemsRes.error;
      if (!txRes.data) return res.status(404).json({ error: 'Transaksi tidak ditemukan.' });

      return res.status(200).json({
        data: {
          ...txRes.data,
          items: itemsRes.data || [],
          store_settings: settingsRes.data || null,
        },
      });
    }

    if (req.method === 'PATCH' || req.method === 'PUT') {
      const user = await requireAuth(req, res, { roles: ['admin'] });
      if (!user) return;

      const body = parseJsonBody(req);
      const parsed = patchTxSchema.safeParse(body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Input update transaksi tidak valid.' });
      }

      if (parsed.data.action === 'void') {
        const { data, error } = await supabase.rpc('void_pos_transaction', {
          p_transaction_id: id,
          p_voided_by: user.id,
        });

        if (error) {
          return res.status(400).json({ error: error.message || 'Gagal membatalkan transaksi.' });
        }

        return res.status(200).json({
          message: `Transaksi ${data.invoice_number} dibatalkan dan stok produk telah dikembalikan.`,
          data,
        });
      }

      if (parsed.data.notes !== undefined) {
        const { data, error } = await supabase
          .from('transactions')
          .update({ notes: parsed.data.notes })
          .eq('id', id)
          .select('*')
          .maybeSingle();

        if (error) throw error;
        if (!data) return res.status(404).json({ error: 'Transaksi tidak ditemukan.' });
        return res.status(200).json({ message: 'Catatan transaksi diperbarui.', data });
      }

      return res.status(400).json({ error: 'Tidak ada aksi yang dipilih.' });
    }

    if (req.method === 'DELETE') {
      const user = await requireAuth(req, res, { roles: ['admin'] });
      if (!user) return;

      const { data: existing, error: fetchErr } = await supabase
        .from('transactions')
        .select('id, invoice_number, status')
        .eq('id', id)
        .maybeSingle();

      if (fetchErr) throw fetchErr;
      if (!existing) return res.status(404).json({ error: 'Transaksi tidak ditemukan.' });

      if (existing.status === 'completed') {
        return res.status(400).json({
          error: 'Batalkan (void) transaksi terlebih dahulu sebelum menghapus agar stok dikembalikan.',
        });
      }

      const { error } = await supabase.from('transactions').delete().eq('id', id);
      if (error) throw error;

      return res.status(200).json({
        message: `Riwayat transaksi ${existing.invoice_number} berhasil dihapus.`,
      });
    }

    return methodNotAllowed(res, ['GET', 'PUT', 'PATCH', 'DELETE']);
  } catch (err) {
    return handleApiError(res, err);
  }
}
