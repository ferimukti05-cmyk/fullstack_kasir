import React, { useState } from 'react';
import { Printer, X, CheckCircle2, Ban } from 'lucide-react';
import { formatCurrency, formatDateTime, getPaymentLabel } from '../lib/format';

export default function ReceiptModal({ open, onClose, transaction, storeSettings }) {
  const [paperSize, setPaperSize] = useState('80mm');

  if (!open || !transaction) return null;

  const settings = transaction.store_settings || storeSettings || {
    store_name: 'KasirKu Store',
    store_address: 'Jl. Merdeka No. 10, Jakarta',
    store_phone: '0812-3456-7890',
    receipt_footer: 'Terima kasih telah berbelanja!',
    currency_symbol: 'Rp',
  };
  const currency = settings.currency_symbol || 'Rp';
  const items = transaction.items || transaction.transaction_items || [];

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-[2px]">
      <div className="no-print absolute inset-0" onClick={onClose} aria-hidden="true" />

      <div className="relative bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md flex flex-col max-h-[92vh] overflow-hidden">
        {/* Header modal (hidden when printing) */}
        <div className="no-print px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {transaction.status === 'voided' ? (
              <Ban className="w-5 h-5 text-rose-600" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            )}
            <div>
              <h3 className="font-bold text-slate-900 text-base">
                {transaction.status === 'voided' ? 'Struk (Dibatalkan)' : 'Struk Transaksi'}
              </h3>
              <p className="text-xs text-slate-500">{transaction.invoice_number}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Preview area */}
        <div className="p-5 overflow-y-auto flex-1 bg-slate-100/80 flex justify-center">
          <div
            id="printable-receipt"
            className={`bg-white text-slate-900 shadow-sm border border-slate-200 rounded-lg p-5 font-mono text-xs leading-relaxed w-full ${
              paperSize === '58mm' ? 'max-w-[240px] receipt-58mm' : 'max-w-[320px]'
            }`}
          >
            {/* Header Toko */}
            <div className="text-center mb-3">
              <div className="font-bold text-sm uppercase tracking-wide">
                {settings.store_name || 'KasirKu Store'}
              </div>
              {settings.store_address && (
                <div className="text-[11px] text-slate-600 mt-0.5">{settings.store_address}</div>
              )}
              {settings.store_phone && (
                <div className="text-[11px] text-slate-600">Telp: {settings.store_phone}</div>
              )}
            </div>

            <div className="border-t border-dashed border-slate-400 my-2" />

            {/* Info Transaksi */}
            <div className="space-y-0.5 text-[11px]">
              <div className="flex justify-between gap-2">
                <span>No. Struk</span>
                <span className="font-bold text-right">{transaction.invoice_number}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span>Tanggal</span>
                <span className="text-right">{formatDateTime(transaction.created_at)}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span>Kasir</span>
                <span className="text-right">{transaction.cashier_name}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span>Pelanggan</span>
                <span className="text-right">{transaction.customer_name || 'Umum'}</span>
              </div>
              {transaction.status === 'voided' && (
                <div className="mt-1.5 py-1 text-center font-bold border border-dashed border-rose-500 text-rose-600 uppercase">
                  *** TRANSAKSI DIBATALKAN ***
                </div>
              )}
            </div>

            <div className="border-t border-dashed border-slate-400 my-2" />

            {/* Item Belanja */}
            <div className="space-y-2">
              {items.map((item, idx) => (
                <div key={item.id || idx} className="text-[11px]">
                  <div className="font-semibold">{item.product_name}</div>
                  <div className="flex justify-between text-slate-700">
                    <span>
                      {item.quantity} {item.unit || 'pcs'} × {formatCurrency(item.unit_price, currency)}
                    </span>
                    <span className="font-medium text-slate-900">
                      {formatCurrency(item.line_total, currency)}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-dashed border-slate-400 my-2" />

            {/* Totals */}
            <div className="space-y-1 text-[11px]">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatCurrency(transaction.subtotal, currency)}</span>
              </div>
              {Number(transaction.discount_amount) > 0 && (
                <div className="flex justify-between">
                  <span>Diskon</span>
                  <span>- {formatCurrency(transaction.discount_amount, currency)}</span>
                </div>
              )}
              {Number(transaction.tax_amount) > 0 && (
                <div className="flex justify-between">
                  <span>Pajak ({transaction.tax_percent}%)</span>
                  <span>{formatCurrency(transaction.tax_amount, currency)}</span>
                </div>
              )}
              <div className="border-t border-dashed border-slate-400 pt-1.5 mt-1.5 flex justify-between font-bold text-xs">
                <span>TOTAL</span>
                <span>{formatCurrency(transaction.total_amount, currency)}</span>
              </div>
              <div className="flex justify-between pt-1">
                <span>Bayar ({getPaymentLabel(transaction.payment_method)})</span>
                <span>{formatCurrency(transaction.amount_paid, currency)}</span>
              </div>
              <div className="flex justify-between font-semibold">
                <span>Kembali</span>
                <span>{formatCurrency(transaction.change_amount, currency)}</span>
              </div>
            </div>

            {transaction.notes && (
              <>
                <div className="border-t border-dashed border-slate-400 my-2" />
                <div className="text-[11px] text-slate-600">Catatan: {transaction.notes}</div>
              </>
            )}

            <div className="border-t border-dashed border-slate-400 my-3" />

            <div className="text-center text-[11px] text-slate-600 whitespace-pre-line">
              {settings.receipt_footer || 'Terima kasih telah berbelanja!'}
            </div>
          </div>
        </div>

        {/* Footer Actions (hidden when printing) */}
        <div className="no-print px-5 py-3.5 border-t border-slate-100 bg-white flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
            {['58mm', '80mm'].map((size) => (
              <button
                key={size}
                onClick={() => setPaperSize(size)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                  paperSize === size
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {size}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Tutup
            </button>
            <button
              onClick={handlePrint}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm"
            >
              <Printer className="w-4 h-4" />
              Cetak Struk
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
