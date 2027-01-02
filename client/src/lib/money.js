/**
 * Pure whole-integer XAF money helpers (NFR-012).
 * All amounts are stored and displayed as whole francs with space separators,
 * e.g. 23 500 XAF. Zero decimals anywhere.
 */

export function toWholeXAF(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num);
}

export function formatXAF(amount) {
  const rounded = toWholeXAF(amount);
  const sign = rounded < 0 ? '-' : '';
  const digits = String(Math.abs(rounded));
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${sign}${grouped} XAF`;
}

/** Calculates a single line total rounded to the nearest whole XAF. */
export function calcLineTotal(quantity, unitPriceXaf) {
  const qty = Number(quantity);
  const unit = Number(unitPriceXaf);
  if (!Number.isFinite(qty) || qty <= 0 || !Number.isFinite(unit) || unit < 0) return 0;
  return Math.round(qty * Math.round(unit));
}

/**
 * Calculates subtotal, discount, VAT, and grand total in whole XAF.
 * Mirrors backend/src/routes/estimates.js integer rounding.
 */
export function calcEstimateTotals(lines = [], discountXaf = 0, vatEnabled = false, vatRate = 0) {
  const subtotalXaf = lines.reduce(
    (sum, line) => sum + calcLineTotal(line.quantity, line.unitPriceXaf),
    0,
  );
  const safeDiscount = Math.max(0, Math.min(subtotalXaf, toWholeXAF(discountXaf)));
  const taxable = subtotalXaf - safeDiscount;
  const safeRate = vatEnabled ? Math.max(0, Math.min(100, Number(vatRate) || 0)) : 0;
  const vatAmountXaf = vatEnabled ? Math.round((taxable * safeRate) / 100) : 0;
  const totalAmountXaf = taxable + vatAmountXaf;
  return { subtotalXaf, discountXaf: safeDiscount, vatAmountXaf, totalAmountXaf };
}

/** Remaining balance after summing payments (never negative for owed balance). */
export function calcBalanceXaf(totalAmountXaf, payments = []) {
  const total = Math.max(0, toWholeXAF(totalAmountXaf));
  const paid = payments.reduce((sum, p) => sum + Math.max(0, toWholeXAF(p.amountXaf)), 0);
  return Math.max(0, total - paid);
}

/** Safe Africa/Douala (UTC+1) YYYY-MM-DD local date formatter. */
export function localDateISO(input) {
  const d = input ? new Date(input) : new Date();
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatDateTime(iso, lang = 'en') {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  try {
    return new Intl.DateTimeFormat(lang === 'fr' ? 'fr-CM' : 'en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return localDateISO(d);
  }
}

export function formatShortDate(iso, lang = 'en') {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  try {
    return new Intl.DateTimeFormat(lang === 'fr' ? 'fr-CM' : 'en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(d);
  } catch {
    return localDateISO(d);
  }
}
