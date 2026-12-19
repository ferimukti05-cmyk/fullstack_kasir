import React, { useEffect, useState } from 'react';
import { Search, Printer, Ban, Trash2, Loader2, RefreshCw } from 'lucide-react';
import { api } from '../lib/api';
import { formatCurrency, formatDateTime, getPaymentBadge, getPaymentLabel } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import ReceiptModal from '../components/ReceiptModal';

export default function TransactionsPage() {
  const { isAdmin, storeSettings } = useAuth();
  const toast = useToast();
  const currency = storeSettings?.currency_symbol || 'Rp';

  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [methodFilter, setMethodFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [selectedTx, setSelectedTx] = useState(null);
  const [receiptOpen, setReceiptOpen] = useState(false);

  const loadTransactions = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter) params.set('status', statusFilter);
      if (methodFilter) params.set('payment_method', methodFilter);
      if (dateFrom) params.set('date_from', dateFrom);
      if (dateTo) params.set('date_to', dateTo);

      const res = await api.get(`/api/transactions?${params.toString()}`);
      setTransactions(res.data || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTransactions();
  }, [statusFilter, methodFilter, dateFrom, dateTo]);

  const handleOpenReceipt = async (tx) => {
    try {
      const res = await api.get(`/api/transactions/${tx.id}`);
      setSelectedTx(res.data);
      setReceiptOpen(true);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleVoid = async (tx) => {
    if (
      !confirm(
        `Batalkan (void) transaksi ${tx.invoice_number}? Stok semua produk dalam transaksi ini akan dikembalikan otomatis.`
      )
    ) {
      return;
    }
    try {
      const res = await api.patch(`/api/transactions/${tx.id}`, { action: 'void' });
      toast.success(res.message || 'Transaksi dibatalkan.');
      loadTransactions();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDelete = async (tx) => {
    if (!confirm(`Hapus permanen riwayat transaksi ${tx.invoice_number}?`)) return;
    try {
      const res = await api.delete(`/api/transactions/${tx.id}`);
      toast.success(res.message || 'Riwayat transaksi dihapus.');
      loadTransactions();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const totalCompleted = transactions
    .filter((t) => t.status === 'completed')
    .reduce((sum, t) => sum + Number(t.total_amount || 0), 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Riwayat Transaksi & Struk
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Total transaksi selesai (sesuai filter):{' '}
            <span className="font-bold text-emerald-700">{formatCurrency(totalCompleted, currency)}</span>
          </p>
        </div>
        <button
          onClick={loadTransactions}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 self-start"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3">
        <div className="relative xl:col-span-2 flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && loadTransactions()}
              placeholder="Cari no. invoice, pelanggan, kasir..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm"
            />
          </div>
          <button
            onClick={loadTransactions}
            className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
          >
            Cari
          </button>
        </div>

        <select
          value={methodFilter}
          onChange={(e) => setMethodFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm"
        >
          <option value="">Semua Metode</option>
          <option value="cash">Tunai</option>
          <option value="qris">QRIS</option>
          <option value="debit">Kartu Debit</option>
          <option value="transfer">Transfer Bank</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm"
        >
          <option value="">Semua Status</option>
          <option value="completed">Selesai</option>
          <option value="voided">Dibatalkan</option>
        </select>

        <div className="flex items-center gap-2">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs"
            title="Dari tanggal"
          />
          <span className="text-slate-400 text-xs">-</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs"
            title="Sampai tanggal"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">No. Invoice</th>
                <th className="px-4 py-3">Tanggal</th>
                <th className="px-4 py-3">Kasir</th>
                <th className="px-4 py-3">Pelanggan</th>
                <th className="px-4 py-3">Metode</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center">
                    <Loader2 className="w-6 h-6 animate-spin text-emerald-600 mx-auto" />
                  </td>
                </tr>
              ) : transactions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-slate-400">
                    Tidak ada transaksi ditemukan.
                  </td>
                </tr>
              ) : (
                transactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono font-semibold text-xs text-slate-900">
                      {tx.invoice_number}
                      <div className="text-[11px] font-sans font-normal text-slate-400 mt-0.5">
                        {(tx.transaction_items || []).reduce((s, i) => s + i.quantity, 0)} item
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                      {formatDateTime(tx.created_at)}
                    </td>
                    <td className="px-4 py-3 text-slate-700 text-xs">{tx.cashier_name}</td>
                    <td className="px-4 py-3 text-slate-700 text-xs">{tx.customer_name || 'Umum'}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold border ${getPaymentBadge(
                          tx.payment_method
                        )}`}
                      >
                        {getPaymentLabel(tx.payment_method)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-slate-900 whitespace-nowrap">
                      {formatCurrency(tx.total_amount, currency)}
                    </td>
                    <td className="px-4 py-3 text-center">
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
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        onClick={() => handleOpenReceipt(tx)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-semibold"
                        title="Lihat & Cetak Struk"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Struk
                      </button>
                      {isAdmin && tx.status === 'completed' && (
                        <button
                          onClick={() => handleVoid(tx)}
                          className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 ml-1"
                          title="Batalkan (Void) & Kembalikan Stok"
                        >
                          <Ban className="w-4 h-4" />
                        </button>
                      )}
                      {isAdmin && tx.status === 'voided' && (
                        <button
                          onClick={() => handleDelete(tx)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 ml-1"
                          title="Hapus Riwayat"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ReceiptModal
        open={receiptOpen}
        onClose={() => setReceiptOpen(false)}
        transaction={selectedTx}
        storeSettings={storeSettings}
      />
    </div>
  );
}
