import { z } from 'zod';
import { requireAuth } from '../_lib/auth.js';
import { getSupabase } from '../_lib/supabase.js';
import { handleApiError, handleOptions, methodNotAllowed, parseJsonBody } from '../_lib/http.js';

const createTxSchema = z.object({
  customer_name: z.string().trim().max(120).optional().default('Umum'),
  payment_method: z.enum(['cash', 'qris', 'debit', 'transfer']),
  amount_paid: z.coerce.number().min(0).default(0),
  discount_amount: z.coerce.number().min(0).default(0),
  tax_percent: z.coerce.number().min(0).max(100).optional(),
  notes: z.string().trim().max(300).optional().nullable(),
  items: z
    .array(
      z.object({
        product_id: z.string().uuid('ID produk tidak valid.'),
        quantity: z.coerce.number().int().min(1, 'Jumlah minimal 1.'),
      })
    )
    .min(1, 'Keranjang belanja masih kosong.'),
});

export default async function handler(req, res) {
  if (handleOptions(req, res)) return;

  try {
    const user = await requireAuth(req, res);
    if (!user) return;

    const supabase = getSupabase();

    if (req.method === 'GET') {
      const search = (req.query?.search || '').trim();
      const status = (req.query?.status || '').trim();
      const paymentMethod = (req.query?.payment_method || '').trim();
      const dateFrom = (req.query?.date_from || '').trim();
      const dateTo = (req.query?.date_to || '').trim();
      const limit = Math.min(Math.max(parseInt(req.query?.limit || '100', 10) || 100, 1), 300);

      let query = supabase
        .from('transactions')
        .select('*, transaction_items(id, product_name, product_sku, quantity, unit_price, unit, line_total)')
        .order('created_at', { ascending: false })
        .limit(limit);

      if (search) {
        query = query.or(
          `invoice_number.ilike.%${search}%,customer_name.ilike.%${search}%,cashier_name.ilike.%${search}%`
        );
      }

      if (status && ['completed', 'voided'].includes(status)) {
        query = query.eq('status', status);
      }

      if (paymentMethod && ['cash', 'qris', 'debit', 'transfer'].includes(paymentMethod)) {
        query = query.eq('payment_method', paymentMethod);
      }

      if (dateFrom) {
        query = query.gte('created_at', `${dateFrom}T00:00:00+07:00`);
      }

      if (dateTo) {
        query = query.lte('created_at', `${dateTo}T23:59:59+07:00`);
      }

      const { data, error } = await query;
      if (error) throw error;

      return res.status(200).json({ data: data || [] });
    }

    if (req.method === 'POST') {
      const body = parseJsonBody(req);
      const parsed = createTxSchema.safeParse(body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Data transaksi tidak valid.',
        });
      }

      const { data, error } = await supabase.rpc('create_pos_transaction', {
        p_cashier_id: user.id,
        p_cashier_name: user.full_name || user.username,
        p_customer_name: parsed.data.customer_name || 'Umum',
        p_payment_method: parsed.data.payment_method,
        p_amount_paid: parsed.data.amount_paid,
        p_discount_amount: parsed.data.discount_amount || 0,
        p_tax_percent: parsed.data.tax_percent ?? null,
        p_notes: parsed.data.notes || null,
        p_items: parsed.data.items,
      });

      if (error) {
        return res.status(400).json({
          error: error.message || 'Gagal memproses transaksi.',
          code: error.code || 'TX_FAILED',
        });
      }

      const { data: settings } = await supabase
        .from('store_settings')
        .select('*')
        .eq('id', 1)
        .maybeSingle();

      return res.status(201).json({
        message: 'Transaksi berhasil disimpan.',
        data: {
          ...data.transaction,
          items: data.items || [],
          store_settings: settings || null,
        },
      });
    }

    return methodNotAllowed(res, ['GET', 'POST']);
  } catch (err) {
    return handleApiError(res, err);
  }
}
