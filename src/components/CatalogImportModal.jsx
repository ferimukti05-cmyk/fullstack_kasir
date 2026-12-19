import React, { useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { Upload, FileSpreadsheet, Download, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import Modal from './Modal';
import { api } from '../lib/api';
import { formatCurrency } from '../lib/format';
import { useToast } from '../context/ToastContext';

const HEADER_ALIASES = {
  sku: ['sku', 'kode', 'kode_produk', 'product_code'],
  barcode: ['barcode', 'ean', 'upc'],
  name: ['name', 'nama', 'nama_produk', 'produk'],
  category: ['category', 'kategori', 'category_name'],
  cost_price: ['cost_price', 'harga_modal', 'hpp', 'modal', 'cost'],
  price: ['price', 'harga', 'harga_jual', 'selling_price'],
  stock: ['stock', 'stok', 'qty', 'jumlah'],
  min_stock: ['min_stock', 'stok_min', 'min_stok', 'minimum_stock'],
  unit: ['unit', 'satuan'],
  description: ['description', 'deskripsi', 'keterangan'],
  image_url: ['image_url', 'gambar', 'foto', 'url_gambar'],
};

function normalizeRow(rawRow) {
  const lowered = {};
  for (const [k, v] of Object.entries(rawRow)) {
    lowered[k.toString().trim().toLowerCase().replace(/\s+/g, '_')] = v;
  }

  const pick = (field) => {
    for (const alias of HEADER_ALIASES[field]) {
      if (lowered[alias] !== undefined && lowered[alias] !== '') {
        return lowered[alias];
      }
    }
    return undefined;
  };

  const toNumber = (val, fallback = 0) => {
    if (val === undefined || val === null || val === '') return fallback;
    if (typeof val === 'number') return Number.isFinite(val) ? val : fallback;
    const cleaned = String(val).replace(/[^0-9.-]/g, '');
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : fallback;
  };

  const sku = String(pick('sku') ?? '').trim().toUpperCase();
  const name = String(pick('name') ?? '').trim();
  const price = toNumber(pick('price'), NaN);

  const errors = [];
  if (!sku) errors.push('SKU kosong');
  if (!name) errors.push('Nama produk kosong');
  if (!Number.isFinite(price) || price < 0) errors.push('Harga tidak valid');

  return {
    sku,
    barcode: pick('barcode') ? String(pick('barcode')).trim() : '',
    name,
    category: pick('category') ? String(pick('category')).trim() : '',
    cost_price: Math.max(0, toNumber(pick('cost_price'), 0)),
    price: Number.isFinite(price) ? price : 0,
    stock: Math.max(0, Math.round(toNumber(pick('stock'), 0))),
    min_stock: Math.max(0, Math.round(toNumber(pick('min_stock'), 5))),
    unit: String(pick('unit') ?? 'pcs').trim() || 'pcs',
    description: pick('description') ? String(pick('description')).trim() : '',
    image_url: pick('image_url') ? String(pick('image_url')).trim() : '',
    is_active: true,
    _errors: errors,
  };
}

export default function CatalogImportModal({ open, onClose, onImported }) {
  const fileRef = useRef(null);
  const toast = useToast();
  const [fileName, setFileName] = useState('');
  const [rows, setRows] = useState([]);
  const [importing, setImporting] = useState(false);

  const validRows = rows.filter((r) => r._errors.length === 0);
  const invalidRows = rows.filter((r) => r._errors.length > 0);

  const resetState = () => {
    setFileName('');
    setRows([]);
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleClose = () => {
    resetState();
    onClose?.();
  };

  const handleDownloadTemplate = () => {
    const sample = [
      {
        sku: 'KOP-001',
        barcode: '8991234567890',
        name: 'Kopi Americano Dingin',
        category: 'Minuman',
        cost_price: 8000,
        price: 16000,
        stock: 50,
        min_stock: 10,
        unit: 'cup',
        description: 'Espresso double shot + air es',
      },
      {
        sku: 'SNK-101',
        barcode: '8991234567891',
        name: 'Pisang Goreng Keju',
        category: 'Snack',
        cost_price: 7000,
        price: 15000,
        stock: 30,
        min_stock: 5,
        unit: 'porsi',
        description: 'Isi 4 potong dengan taburan keju',
      },
    ];
    const ws = XLSX.utils.json_to_sheet(sample);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Katalog');
    XLSX.writeFile(wb, 'template-katalog-kasirku.xlsx');
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array' });
      const firstSheet = wb.SheetNames[0];
      if (!firstSheet) {
        toast.error('File tidak memiliki sheet data.');
        return;
      }
      const json = XLSX.utils.sheet_to_json(wb.Sheets[firstSheet], { defval: '' });
      if (!json.length) {
        toast.error('File kosong. Gunakan template yang tersedia.');
        return;
      }

      const normalized = json.map(normalizeRow);
      setFileName(file.name);
      setRows(normalized);
    } catch (err) {
      toast.error(`Gagal membaca file: ${err.message}`);
    }
  };

  const handleImport = async () => {
    if (validRows.length === 0) {
      toast.error('Tidak ada baris produk yang valid untuk diimpor.');
      return;
    }

    setImporting(true);
    try {
      const payload = validRows.map(({ _errors, ...rest }) => rest);
      const res = await api.post('/api/products/bulk', { items: payload });
      toast.success(res.message || `${payload.length} produk berhasil diimpor.`);
      onImported?.();
      handleClose();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setImporting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      size="xl"
      title="Upload Katalog Produk (Excel / CSV)"
      subtitle="Impor banyak produk sekaligus. Produk dengan SKU sama akan otomatis diperbarui, dan kategori baru akan dibuat otomatis."
      footer={
        <>
          <button
            onClick={handleClose}
            className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-white"
          >
            Batal
          </button>
          <button
            onClick={handleImport}
            disabled={importing || validRows.length === 0}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-semibold shadow-sm"
          >
            {importing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            Impor {validRows.length > 0 ? `${validRows.length} Produk` : ''}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
          <div className="flex items-start gap-3">
            <FileSpreadsheet className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-semibold text-slate-800">Format Kolom Template</p>
              <p className="text-xs text-slate-500 mt-0.5">
                Kolom wajib: <code className="bg-slate-200/70 px-1 rounded">sku</code>,{' '}
                <code className="bg-slate-200/70 px-1 rounded">name</code>,{' '}
                <code className="bg-slate-200/70 px-1 rounded">price</code>. Opsional: barcode, category,
                cost_price, stock, min_stock, unit, description, image_url.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700 shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Unduh Template .xlsx
          </button>
        </div>

        {/* Dropzone */}
        <label className="flex flex-col items-center justify-center gap-2 p-8 border-2 border-dashed border-slate-300 hover:border-emerald-500 hover:bg-emerald-50/30 rounded-2xl transition-colors cursor-pointer text-center">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <Upload className="w-6 h-6" />
          </div>
          <div className="text-sm font-semibold text-slate-800">
            {fileName ? `File dipilih: ${fileName}` : 'Pilih file .xlsx, .xls, atau .csv'}
          </div>
          <p className="text-xs text-slate-500">Maksimal 500 baris produk per sekali upload</p>
          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileChange}
            className="hidden"
          />
        </label>

        {/* Preview */}
        {rows.length > 0 && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {validRows.length} baris valid
              </span>
              {invalidRows.length > 0 && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                  <AlertCircle className="w-3.5 h-3.5" />
                  {invalidRows.length} baris bermasalah (akan dilewati)
                </span>
              )}
              <button
                type="button"
                onClick={resetState}
                className="ml-auto text-slate-500 hover:text-slate-700 underline"
              >
                Ganti file
              </button>
            </div>

            <div className="border border-slate-200 rounded-xl overflow-x-auto max-h-72 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-semibold sticky top-0 border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5">SKU</th>
                    <th className="px-3 py-2.5">Nama Produk</th>
                    <th className="px-3 py-2.5">Kategori</th>
                    <th className="px-3 py-2.5 text-right">Harga Jual</th>
                    <th className="px-3 py-2.5 text-right">Stok</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.slice(0, 100).map((row, idx) => (
                    <tr
                      key={`${row.sku}-${idx}`}
                      className={row._errors.length > 0 ? 'bg-rose-50/50' : ''}
                    >
                      <td className="px-3 py-2 whitespace-nowrap">
                        {row._errors.length > 0 ? (
                          <span className="text-rose-600 font-medium">{row._errors.join(', ')}</span>
                        ) : (
                          <span className="text-emerald-600 font-semibold">Valid</span>
                        )}
                      </td>
                      <td className="px-3 py-2 font-mono">{row.sku || '-'}</td>
                      <td className="px-3 py-2 font-medium text-slate-800">{row.name || '-'}</td>
                      <td className="px-3 py-2 text-slate-600">{row.category || '-'}</td>
                      <td className="px-3 py-2 text-right font-medium">
                        {formatCurrency(row.price)}
                      </td>
                      <td className="px-3 py-2 text-right">
                        {row.stock} {row.unit}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {rows.length > 100 && (
              <p className="text-xs text-slate-500">
                Menampilkan 100 dari {rows.length} baris pertama. Semua baris valid tetap akan diimpor.
              </p>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
