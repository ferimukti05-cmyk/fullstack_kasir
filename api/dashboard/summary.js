import { requireAuth } from '../_lib/auth.js';
import { getSupabase } from '../_lib/supabase.js';
import { handleApiError, handleOptions, methodNotAllowed } from '../_lib/http.js';

export default async function handler(req, res) {
  if (handleOptions(req, res)) return;
  if (req.method !== 'GET') return methodNotAllowed(res, ['GET']);

  try {
    const user = await requireAuth(req, res);
    if (!user) return;

    const supabase = getSupabase();

    // Awal hari ini (Asia/Jakarta UTC+7)
    const now = new Date();
    const wibNow = new Date(now.getTime() + 7 * 60 * 60 * 1000);
    const yyyy = wibNow.getUTCFullYear();
    const mm = String(wibNow.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(wibNow.getUTCDate()).padStart(2, '0');
    const todayStartIso = `${yyyy}-${mm}-${dd}T00:00:00+07:00`;

    // 7 hari terakhir
    const sevenDaysAgo = new Date(wibNow.getTime() - 6 * 24 * 60 * 60 * 1000);
    const sevenDaysStartIso = `${sevenDaysAgo.getUTCFullYear()}-${String(
      sevenDaysAgo.getUTCMonth() + 1
    ).padStart(2, '0')}-${String(sevenDaysAgo.getUTCDate()).padStart(2, '0')}T00:00:00+07:00`;

    const [
      todayTxRes,
      weekTxRes,
      productsRes,
      usersCountRes,
      recentTxRes,
    ] = await Promise.all([
      supabase
        .from('transactions')
        .select('id, total_amount, payment_method, status')
        .gte('created_at', todayStartIso),
      supabase
        .from('transactions')
        .select('id, total_amount, created_at, status')
        .eq('status', 'completed')
        .gte('created_at', sevenDaysStartIso),
      supabase
        .from('products')
        .select('id, name, sku, stock, min_stock, price, is_active'),
      supabase
        .from('users')
        .select('id', { count: 'exact', head: true })
        .eq('is_active', true),
      supabase
        .from('transactions')
        .select('id, invoice_number, cashier_name, customer_name, total_amount, payment_method, status, created_at')
        .order('created_at', { ascending: false })
        .limit(8),
    ]);

    if (todayTxRes.error) throw todayTxRes.error;
    if (weekTxRes.error) throw weekTxRes.error;
    if (productsRes.error) throw productsRes.error;
    if (recentTxRes.error) throw recentTxRes.error;

    const completedToday = (todayTxRes.data || []).filter((t) => t.status === 'completed');
    const todayRevenue = completedToday.reduce((sum, t) => sum + Number(t.total_amount || 0), 0);
    const todayTransactions = completedToday.length;

    const products = productsRes.data || [];
    const activeProducts = products.filter((p) => p.is_active);
    const lowStockProducts = activeProducts
      .filter((p) => Number(p.stock) <= Number(p.min_stock))
      .sort((a, b) => a.stock - b.stock)
      .slice(0, 6);

    // Hitung grafik penjualan 7 hari terakhir
    const dailyMap = new Map();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(wibNow.getTime() - i * 24 * 60 * 60 * 1000);
      const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
        d.getUTCDate()
      ).padStart(2, '0')}`;
      dailyMap.set(key, {
        date: key,
        label: `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}`,
        revenue: 0,
        count: 0,
      });
    }

    for (const tx of weekTxRes.data || []) {
      const txWib = new Date(new Date(tx.created_at).getTime() + 7 * 60 * 60 * 1000);
      const key = `${txWib.getUTCFullYear()}-${String(txWib.getUTCMonth() + 1).padStart(2, '0')}-${String(
        txWib.getUTCDate()
      ).padStart(2, '0')}`;
      if (dailyMap.has(key)) {
        const entry = dailyMap.get(key);
        entry.revenue += Number(tx.total_amount || 0);
        entry.count += 1;
      }
    }

    // Breakdown metode pembayaran hari ini
    const paymentBreakdown = { cash: 0, qris: 0, debit: 0, transfer: 0 };
    for (const tx of completedToday) {
      if (paymentBreakdown[tx.payment_method] !== undefined) {
        paymentBreakdown[tx.payment_method] += Number(tx.total_amount || 0);
      }
    }

    return res.status(200).json({
      data: {
        today_revenue: todayRevenue,
        today_transactions: todayTransactions,
        total_products: activeProducts.length,
        low_stock_count: activeProducts.filter((p) => Number(p.stock) <= Number(p.min_stock)).length,
        active_users: usersCountRes.count || 0,
        low_stock_products: lowStockProducts,
        recent_transactions: recentTxRes.data || [],
        daily_sales: Array.from(dailyMap.values()),
        payment_breakdown: paymentBreakdown,
      },
    });
  } catch (err) {
    return handleApiError(res, err);
  }
}
