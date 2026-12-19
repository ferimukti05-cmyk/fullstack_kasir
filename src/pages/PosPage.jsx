import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  Package,
  Banknote,
  QrCode,
  CreditCard,
  Building2,
  Loader2,
  CheckCircle2,
  RotateCcw,
} from 'lucide-react';
import { api } from '../lib/api';
import { formatCurrency } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import ReceiptModal from '../components/ReceiptModal';

const METHOD_ICONS = {
  cash: Banknote,
  qris: QrCode,
  debit: CreditCard,
  transfer: Building2,
};

export default function PosPage() {
  const { storeSettings } = useAuth();
  const toast = useToast();
  const currency = storeSettings?.currency_symbol || 'Rp';
  const defaultTax = Number(storeSettings?.tax_percent || 0);

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');

  // Cart state
  const [cart, setCart] = useState([]);
  const [customerName, setCustomerName] = useState('Umum');
  const [discountInput, setDiscountInput] = useState('');
  const [taxPercent, setTaxPercent] = useState(defaultTax);
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [amountPaidInput, setAmountPaidInput] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Receipt modal
  const [lastTransaction, setLastTransaction] = useState(null);
  const [receiptOpen, setReceiptOpen] = useState(false);

  useEffect(() => {
    setTaxPercent(Number(storeSettings?.tax_percent || 0));
  }, [storeSettings?.tax_percent]);

  const loadCatalog = async () => {
    setLoading(true);
    try {
      const [prodRes, catRes] = await Promise.all([
        api.get('/api/products?active=true'),
        api.get('/api/categories'),
      ]);
      setProducts(prodRes.data || []);
      setCategories(catRes.data || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCatalog();
  }, []);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchCat = selectedCategory === 'all' || p.category_id === selectedCategory;
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.barcode || '').toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [products, search, selectedCategory]);

  const addToCart = (product) => {
    if (product.stock <= 0) {
      toast.error(`Stok "${product.name}" habis.`);
      return;
    }

    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) {
          toast.info(`Maksimal stok tersedia untuk "${product.name}" (${product.stock}).`);
          return prev;
        }
        return prev.map((item) =>
          item.product.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const handleSearchKeyDown = (e) => {
    if (e.key === 'Enter' && search.trim()) {
      const q = search.trim().toLowerCase();
      const exact = products.find(
        (p) => p.sku.toLowerCase() === q || (p.barcode || '').toLowerCase() === q
      );
      if (exact) {
        addToCart(exact);
        setSearch('');
      } else if (filteredProducts.length === 1) {
        addToCart(filteredProducts[0]);
        setSearch('');
      }
    }
  };

  const updateQty = (productId, delta) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.product.id !== productId) return item;
          const next = item.quantity + delta;
          if (next > item.product.stock) {
            toast.info(`Stok tersisa ${item.product.stock}.`);
            return item;
          }
          return { ...item, quantity: next };
        })
        .filter((item) => item.quantity > 0)
    );
  };

  const removeFromCart = (productId) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const clearCart = () => {
    setCart([]);
    setCustomerName('Umum');
    setDiscountInput('');
    setAmountPaidInput('');
    setNotes('');
    setPaymentMethod('cash');
  };

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + Number(item.product.price) * item.quantity, 0),
    [cart]
  );

  const discountAmount = Math.min(subtotal, Math.max(0, Number(discountInput) || 0));
  const taxAmount = Math.round(((subtotal - discountAmount) * Math.max(0, Number(taxPercent) || 0)) / 100);
  const grandTotal = subtotal - discountAmount + taxAmount;
  const amountPaid = paymentMethod === 'cash' ? Number(amountPaidInput) || 0 : grandTotal;
  const changeAmount = paymentMethod === 'cash' ? Math.max(0, amountPaid - grandTotal) : 0;
  const isCashShort = paymentMethod === 'cash' && grandTotal > 0 && amountPaid < grandTotal;

  const handleCheckout = async () => {
    if (cart.length === 0) {
      toast.error('Keranjang belanja masih kosong.');
      return;
    }
    if (isCashShort) {
      toast.error('Nominal pembayaran tunai kurang dari total belanja.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        customer_name: customerName.trim() || 'Umum',
        payment_method: paymentMethod,
        amount_paid: paymentMethod === 'cash' ? amountPaid : grandTotal,
        discount_amount: discountAmount,
        tax_percent: Number(taxPercent) || 0,
        notes: notes.trim() || null,
        items: cart.map((item) => ({
          product_id: item.product.id,
          quantity: item.quantity,
        })),
      };

      const res = await api.post('/api/transactions', payload);
      toast.success(`Transaksi ${res.data.invoice_number} berhasil!`);
      setLastTransaction(res.data);
      setReceiptOpen(true);
      clearCart();
      // Refresh stok produk
      loadCatalog();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const quickCashOptions = useMemo(() => {
    if (grandTotal <= 0) return [];
    const presets = [20000, 50000, 100000, 200000];
    return Array.from(new Set([grandTotal, ...presets.filter((n) => n >= grandTotal)])).slice(0, 4);
  }, [grandTotal]);

  return (
    <div className="flex flex-col xl:flex-row gap-5 xl:h-[calc(100vh-3rem)]">
      {/* Left: Catalog */}
      <div className="flex-1 flex flex-col min-w-0 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 space-y-3">
          <div className="relative">
            <Search className="w-4.5 h-4.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              placeholder="Cari produk, SKU, atau scan barcode lalu tekan Enter..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
            />
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              onClick={() => setSelectedCategory('all')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
                selectedCategory === 'all'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Semua ({products.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
                  selectedCategory === cat.id
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {loading ? (
            <div className="h-64 flex items-center justify-center">
              <Loader2 className="w-7 h-7 animate-spin text-emerald-600" />
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-slate-400">
              <Package className="w-10 h-10 mb-2 opacity-50" />
              <p className="text-sm font-medium">Produk tidak ditemukan</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5 gap-3">
              {filteredProducts.map((product) => {
                const inCart = cart.find((i) => i.product.id === product.id)?.quantity || 0;
                const outOfStock = product.stock <= 0;

                return (
                  <button
                    key={product.id}
                    type="button"
                    disabled={outOfStock}
                    onClick={() => addToCart(product)}
                    className={`group text-left rounded-2xl border overflow-hidden flex flex-col transition-all ${
                      outOfStock
                        ? 'opacity-55 border-slate-200 bg-slate-50 cursor-not-allowed'
                        : inCart > 0
                          ? 'border-emerald-500 ring-2 ring-emerald-500/20 bg-emerald-50/20 shadow-sm'
                          : 'border-slate-200 bg-white hover:border-emerald-300 hover:shadow-md'
                    }`}
                  >
                    <div className="aspect-[4/3] bg-slate-100 relative overflow-hidden w-full">
                      {product.image_url ? (
                        <img
                          src={product.image_url}
                          alt={product.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-300">
                          <Package className="w-9 h-9" />
                        </div>
                      )}
                      {inCart > 0 && (
                        <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-emerald-600 text-white text-xs font-bold flex items-center justify-center shadow">
                          {inCart}
                        </span>
                      )}
                      <span
                        className={`absolute bottom-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          outOfStock
                            ? 'bg-rose-600 text-white'
                            : product.stock <= product.min_stock
                              ? 'bg-amber-500 text-white'
                              : 'bg-slate-900/75 text-white'
                        }`}
                      >
                        {outOfStock ? 'Habis' : `Stok ${product.stock}`}
                      </span>
                    </div>
                    <div className="p-3 flex-1 flex flex-col">
                      <span className="text-[10px] font-mono text-slate-400">{product.sku}</span>
                      <h3 className="text-xs font-bold text-slate-800 line-clamp-2 mt-0.5 flex-1">
                        {product.name}
                      </h3>
                      <p className="text-sm font-extrabold text-emerald-700 mt-1.5">
                        {formatCurrency(product.price, currency)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Right: Cart & Checkout */}
      <div className="w-full xl:w-[400px] shrink-0 bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-col overflow-hidden">
        <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingCart className="w-5 h-5 text-emerald-600" />
            <h2 className="font-bold text-slate-900">Keranjang</h2>
            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
              {cart.reduce((s, i) => s + i.quantity, 0)} item
            </span>
          </div>
          {cart.length > 0 && (
            <button
              type="button"
              onClick={clearCart}
              className="text-xs font-medium text-rose-600 hover:text-rose-700 inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Kosongkan
            </button>
          )}
        </div>

        {/* Cart items */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2 min-h-[160px] max-h-[320px] xl:max-h-none">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-slate-400 py-10">
              <ShoppingCart className="w-10 h-10 mb-2 opacity-40" />
              <p className="text-sm font-medium">Keranjang masih kosong</p>
              <p className="text-xs mt-0.5">Klik produk di sebelah kiri untuk menambahkan</p>
            </div>
          ) : (
            cart.map(({ product, quantity }) => (
              <div
                key={product.id}
                className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex items-center gap-2.5"
              >
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-slate-800 truncate">{product.name}</p>
                  <p className="text-[11px] text-slate-500">
                    {formatCurrency(product.price, currency)} / {product.unit}
                  </p>
                </div>
                <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg p-0.5">
                  <button
                    type="button"
                    onClick={() => updateQty(product.id, -1)}
                    className="w-6 h-6 flex items-center justify-center rounded hover:bg-slate-100 text-slate-600"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-7 text-center text-xs font-bold">{quantity}</span>
                  <button
                    type="button"
                    onClick={() => updateQty(product.id, 1)}
                    className="w-6 h-6 flex items-center justify-center rounded hover:bg-slate-100 text-slate-600"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="text-right min-w-[74px]">
                  <p className="text-xs font-bold text-slate-900">
                    {formatCurrency(product.price * quantity, currency)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => removeFromCart(product.id)}
                  className="p-1 text-slate-400 hover:text-rose-600"
                  aria-label="Hapus item"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>

        {/* Checkout form */}
        <div className="border-t border-slate-200 bg-slate-50/70 p-4 space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Pelanggan
              </label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Umum"
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Diskon ({currency})
              </label>
              <input
                type="number"
                min="0"
                value={discountInput}
                onChange={(e) => setDiscountInput(e.target.value)}
                placeholder="0"
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
              />
            </div>
          </div>

          {/* Payment method */}
          <div className="grid grid-cols-4 gap-1.5">
            {[
              { value: 'cash', label: 'Tunai' },
              { value: 'qris', label: 'QRIS' },
              { value: 'debit', label: 'Debit' },
              { value: 'transfer', label: 'Transfer' },
            ].map((m) => {
              const Icon = METHOD_ICONS[m.value];
              const active = paymentMethod === m.value;
              return (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => setPaymentMethod(m.value)}
                  className={`flex flex-col items-center justify-center py-2 px-1 rounded-xl border text-[11px] font-semibold transition-colors ${
                    active
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-4 h-4 mb-0.5" />
                  {m.label}
                </button>
              );
            })}
          </div>

          {/* Totals */}
          <div className="space-y-1 text-xs bg-white rounded-xl border border-slate-200 p-3">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span>{formatCurrency(subtotal, currency)}</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-rose-600">
                <span>Diskon</span>
                <span>- {formatCurrency(discountAmount, currency)}</span>
              </div>
            )}
            {taxPercent > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Pajak ({taxPercent}%)</span>
                <span>{formatCurrency(taxAmount, currency)}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-extrabold text-slate-900 pt-1.5 border-t border-slate-100">
              <span>Total</span>
              <span className="text-emerald-700">{formatCurrency(grandTotal, currency)}</span>
            </div>
          </div>

          {paymentMethod === 'cash' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[11px] font-semibold text-slate-600">Nominal Bayar</label>
                <span className="text-xs font-bold text-slate-700">
                  Kembali: {formatCurrency(changeAmount, currency)}
                </span>
              </div>
              <input
                type="number"
                min="0"
                value={amountPaidInput}
                onChange={(e) => setAmountPaidInput(e.target.value)}
                placeholder="Masukkan jumlah uang diterima"
                className={`w-full px-3 py-2 rounded-xl border bg-white text-sm font-bold focus:outline-none focus:ring-2 ${
                  isCashShort
                    ? 'border-rose-400 focus:ring-rose-500/20'
                    : 'border-slate-300 focus:ring-emerald-500/20 focus:border-emerald-500'
                }`}
              />
              {quickCashOptions.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {quickCashOptions.map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setAmountPaidInput(String(val))}
                      className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-emerald-400 text-[11px] font-semibold text-slate-700"
                    >
                      {val === grandTotal ? 'Uang Pas' : formatCurrency(val, currency)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Catatan transaksi (opsional)"
            className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
          />

          <button
            type="button"
            onClick={handleCheckout}
            disabled={submitting || cart.length === 0 || isCashShort}
            className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-sm shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 transition-colors"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Memproses...
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4.5 h-4.5" />
                Bayar & Cetak Struk
              </>
            )}
          </button>
        </div>
      </div>

      <ReceiptModal
        open={receiptOpen}
        onClose={() => setReceiptOpen(false)}
        transaction={lastTransaction}
        storeSettings={storeSettings}
      />
    </div>
  );
}
