export function formatCurrency(value, symbol = 'Rp') {
  const num = Number(value || 0);
  return `${symbol} ${num.toLocaleString('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`;
}

export function formatDateTime(iso) {
  if (!iso) return '-';
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function formatShortDate(iso) {
  if (!iso) return '-';
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export const PAYMENT_METHODS = [
  { value: 'cash', label: 'Tunai', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { value: 'qris', label: 'QRIS', badge: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  { value: 'debit', label: 'Kartu Debit', badge: 'bg-sky-50 text-sky-700 border-sky-200' },
  { value: 'transfer', label: 'Transfer Bank', badge: 'bg-amber-50 text-amber-700 border-amber-200' },
];

export function getPaymentLabel(method) {
  return PAYMENT_METHODS.find((m) => m.value === method)?.label || method;
}

export function getPaymentBadge(method) {
  return PAYMENT_METHODS.find((m) => m.value === method)?.badge || 'bg-slate-50 text-slate-700 border-slate-200';
}
