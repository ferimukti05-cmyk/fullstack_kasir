import React, { useEffect, useState } from 'react';
import { Save, Loader2, Store } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function SettingsPage() {
  const { storeSettings, setStoreSettings } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState(storeSettings);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(storeSettings);
  }, [storeSettings]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.put('/api/settings', {
        store_name: form.store_name,
        store_address: form.store_address,
        store_phone: form.store_phone,
        receipt_footer: form.receipt_footer,
        tax_percent: Number(form.tax_percent) || 0,
        currency_symbol: form.currency_symbol || 'Rp',
      });
      setStoreSettings(res.data);
      toast.success(res.message || 'Pengaturan toko berhasil disimpan.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 max-w-5xl">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Pengaturan Toko</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Informasi ini akan ditampilkan di header dan footer struk transaksi
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form
          onSubmit={handleSave}
          className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Toko *</label>
            <input
              required
              value={form.store_name || ''}
              onChange={(e) => setForm((p) => ({ ...p, store_name: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Alamat Toko</label>
            <textarea
              rows={2}
              value={form.store_address || ''}
              onChange={(e) => setForm((p) => ({ ...p, store_address: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">No. Telepon</label>
              <input
                value={form.store_phone || ''}
                onChange={(e) => setForm((p) => ({ ...p, store_phone: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Pajak Default (%)</label>
              <input
                type="number"
                min="0"
                max="100"
                step="0.1"
                value={form.tax_percent ?? 0}
                onChange={(e) => setForm((p) => ({ ...p, tax_percent: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Simbol Mata Uang</label>
              <input
                value={form.currency_symbol || 'Rp'}
                onChange={(e) => setForm((p) => ({ ...p, currency_symbol: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Footer Struk (Ucapan Terima Kasih / Catatan)
            </label>
            <textarea
              rows={3}
              value={form.receipt_footer || ''}
              onChange={(e) => setForm((p) => ({ ...p, receipt_footer: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-semibold shadow-sm"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Simpan Pengaturan
            </button>
          </div>
        </form>

        {/* Live receipt preview */}
        <div className="bg-slate-100 rounded-2xl border border-slate-200 p-5 flex flex-col items-center">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
            <Store className="w-3.5 h-3.5" />
            Preview Struk
          </div>
          <div className="w-full max-w-[260px] bg-white rounded-lg border border-slate-200 shadow-xs p-4 font-mono text-[11px] leading-relaxed text-slate-800">
            <div className="text-center">
              <div className="font-bold text-xs uppercase">{form.store_name || 'Nama Toko'}</div>
              {form.store_address && <div className="text-[10px] text-slate-500 mt-0.5">{form.store_address}</div>}
              {form.store_phone && <div className="text-[10px] text-slate-500">Telp: {form.store_phone}</div>}
            </div>
            <div className="border-t border-dashed border-slate-300 my-2.5" />
            <div className="flex justify-between">
              <span>Es Kopi Susu</span>
              <span>{form.currency_symbol || 'Rp'} 18.000</span>
            </div>
            <div className="flex justify-between text-slate-500 text-[10px]">
              <span>1 cup × {form.currency_symbol || 'Rp'} 18.000</span>
            </div>
            <div className="border-t border-dashed border-slate-300 my-2.5" />
            <div className="flex justify-between font-bold">
              <span>TOTAL</span>
              <span>{form.currency_symbol || 'Rp'} 18.000</span>
            </div>
            {Number(form.tax_percent) > 0 && (
              <div className="text-[10px] text-slate-500 text-right">
                Termasuk pajak {form.tax_percent}%
              </div>
            )}
            <div className="border-t border-dashed border-slate-300 my-2.5" />
            <div className="text-center text-[10px] text-slate-500 whitespace-pre-line">
              {form.receipt_footer || 'Terima kasih telah berbelanja!'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
