import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  TrendingUp,
  ReceiptText,
  Package,
  AlertTriangle,
  ShoppingCart,
  ArrowRight,
  RefreshCw,
  Loader2,
  Users,
} from 'lucide-react';
import { api } from '../lib/api';
import { formatCurrency, formatDateTime, getPaymentBadge, getPaymentLabel } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function DashboardPage() {
  const { user, storeSettings, isAdmin } = useAuth();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const currency = storeSettings?.currency_symbol || 'Rp';

  const loadSummary = async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/dashboard/summary');
      setData(res.data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSummary();
  }, []);

  const maxRevenue = Math.max(
    1,
    ...(data?.daily_sales || []).map((d) => Number(d.revenue || 0))
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Halo, {user?.full_name || user?.username}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Ringkasan performa penjualan {storeSettings?.store_name || 'toko'} hari ini
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={loadSummary}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-sm font-medium text-slate-700"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <Link
            to="/pos"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm"
          >
            <ShoppingCart className="w-4 h-4" />
            Buka Kasir
          </Link>
        </div>
      </div>

      {loading && !data ? (
        <div className="h-64 flex items-center justify-center">
          <Loader2 className="w-7 h-7 animate-spin text-emerald-600" />
        </div>
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  Omzet Hari Ini
                </span>
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <TrendingUp className="w-4.5 h-4.5" />
                </div>
              </div>
              <div className="text-2xl font-extrabold text-slate-900">
                {formatCurrency(data?.today_revenue || 0, currency)}
              </div>
              <p className="text-xs text-slate-500 mt-1">Transaksi selesai hari ini</p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  Total Transaksi
                </span>
                <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <ReceiptText className="w-4.5 h-4.5" />
                </div>
              </div>
              <div className="text-2xl font-extrabold text-slate-900">
                {data?.today_transactions || 0}
              </div>
              <p className="text-xs text-slate-500 mt-1">Struk tercetak hari ini</p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  Produk Aktif
                </span>
                <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                  <Package className="w-4.5 h-4.5" />
                </div>
              </div>
              <div className="text-2xl font-extrabold text-slate-900">
                {data?.total_products || 0}
              </div>
              <p className="text-xs text-slate-500 mt-1">
                {data?.active_users || 0} user aktif terdaftar
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  Stok Menipis
                </span>
                <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                  <AlertTriangle className="w-4.5 h-4.5" />
                </div>
              </div>
              <div className="text-2xl font-extrabold text-slate-900">
                {data?.low_stock_count || 0}
              </div>
              <p className="text-xs text-slate-500 mt-1">Produk ≤ batas stok minimum</p>
            </div>
          </div>

          {/* Chart & Low stock */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <div className="xl:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h2 className="font-bold text-slate-900">Penjualan 7 Hari Terakhir</h2>
                  <p className="text-xs text-slate-500">Total omzet transaksi selesai per hari</p>
                </div>
              </div>

              <div className="h-56 flex items-end justify-between gap-2 sm:gap-4 pt-6">
                {(data?.daily_sales || []).map((day) => {
                  const pct = Math.max(4, Math.round((Number(day.revenue) / maxRevenue) * 100));
                  return (
                    <div key={day.date} className="flex-1 flex flex-col items-center gap-2 h-full justify-end group">
                      <div className="text-[10px] font-semibold text-slate-600 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                        {formatCurrency(day.revenue, currency)}
                      </div>
                      <div
                        className="w-full max-w-12 rounded-t-xl bg-emerald-500 group-hover:bg-emerald-600 transition-all relative"
                        style={{ height: `${day.revenue > 0 ? pct : 3}%` }}
                        title={`${day.label}: ${formatCurrency(day.revenue, currency)} (${day.count} transaksi)`}
                      />
                      <span className="text-[11px] font-medium text-slate-500">{day.label}</span>
                    </div>
                  );
                })}
              </div>

              {/* Payment breakdown */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-5 border-t border-slate-100">
                {[
                  { key: 'cash', label: 'Tunai' },
                  { key: 'qris', label: 'QRIS' },
                  { key: 'debit', label: 'Debit' },
                  { key: 'transfer', label: 'Transfer' },
                ].map((m) => (
                  <div key={m.key} className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="text-[11px] font-medium text-slate-500">{m.label} Hari Ini</div>
                    <div className="text-sm font-bold text-slate-800 mt-0.5">
                      {formatCurrency(data?.payment_breakdown?.[m.key] || 0, currency)}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Low stock alert */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-bold text-slate-900">Peringatan Stok</h2>
                  <p className="text-xs text-slate-500">Produk yang perlu segera restock</p>
                </div>
                <Link
                  to="/products"
                  className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 inline-flex items-center gap-1"
                >
                  Katalog <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="flex-1 space-y-2.5">
                {(data?.low_stock_products || []).length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center py-8 text-slate-400">
                    <Package className="w-8 h-8 mb-2 opacity-50" />
                    <p className="text-sm font-medium">Semua stok produk aman!</p>
                  </div>
                ) : (
                  data.low_stock_products.map((prod) => (
                    <div
                      key={prod.id}
                      className="flex items-center justify-between p-3 rounded-xl bg-amber-50/60 border border-amber-100"
                    >
                      <div className="min-w-0 pr-2">
                        <p className="text-sm font-semibold text-slate-800 truncate">{prod.name}</p>
                        <p className="text-[11px] font-mono text-slate-500">{prod.sku}</p>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-bold shrink-0 ${
                          prod.stock === 0
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        Sisa {prod.stock}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Recent Transactions */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="font-bold text-slate-900">Transaksi Terbaru</h2>
                <p className="text-xs text-slate-500">8 transaksi terakhir dari kasir</p>
              </div>
              <Link
                to="/transactions"
                className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 inline-flex items-center gap-1"
              >
                Lihat Semua <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500 border-b border-slate-100">
                  <tr>
                    <th className="px-5 py-3">No. Invoice</th>
                    <th className="px-5 py-3">Waktu</th>
                    <th className="px-5 py-3">Pelanggan</th>
                    <th className="px-5 py-3">Kasir</th>
                    <th className="px-5 py-3">Pembayaran</th>
                    <th className="px-5 py-3 text-right">Total</th>
                    <th className="px-5 py-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(data?.recent_transactions || []).length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-5 py-10 text-center text-slate-400">
                        Belum ada transaksi tercatat.
                      </td>
                    </tr>
                  ) : (
                    data.recent_transactions.map((tx) => (
                      <tr key={tx.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3 font-mono font-semibold text-slate-800 text-xs">
                          {tx.invoice_number}
                        </td>
                        <td className="px-5 py-3 text-xs text-slate-500 whitespace-nowrap">
                          {formatDateTime(tx.created_at)}
                        </td>
                        <td className="px-5 py-3 text-slate-700">{tx.customer_name || 'Umum'}</td>
                        <td className="px-5 py-3 text-slate-600">{tx.cashier_name}</td>
                        <td className="px-5 py-3">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold border ${getPaymentBadge(
                              tx.payment_method
                            )}`}
                          >
                            {getPaymentLabel(tx.payment_method)}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-right font-bold text-slate-900 whitespace-nowrap">
                          {formatCurrency(tx.total_amount, currency)}
                        </td>
                        <td className="px-5 py-3 text-center">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                              tx.status === 'voided'
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {tx.status === 'voided' ? 'Batal' : 'Selesai'}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {isAdmin && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Link
                to="/products"
                className="flex items-center justify-between p-4 rounded-2xl bg-white border border-slate-200 hover:border-emerald-300 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <Package className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-bold text-sm text-slate-900">Upload Katalog Produk</p>
                    <p className="text-xs text-slate-500">Tambah produk manual atau impor massal Excel/CSV</p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400" />
              </Link>
              <Link
                to="/users"
                className="flex items-center justify-between p-4 rounded-2xl bg-white border border-slate-200 hover:border-emerald-300 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <Users className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-bold text-sm text-slate-900">Manajemen User Kasir</p>
                    <p className="text-xs text-slate-500">Tambah akun kasir baru atau kelola akses admin</p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400" />
              </Link>
            </div>
          )}
        </>
      )}
    </div>
  );
}
