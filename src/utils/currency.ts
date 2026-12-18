import { KNOWN_CURRENCIES, countryById } from '../data/constants';
import type { CurrencyCode, ExchangeRates, LangCode, Transaction } from '../types';
import { computeRealAnimatedAmount } from './chartFocus';

export function toUAH(amount: number, currency: CurrencyCode, rates: ExchangeRates): number {
  const val = Number(amount) || 0;
  if (currency === 'USD') return val * (rates.USD || 41.5);
  if (currency === 'EUR') return val * (rates.EUR || 45.2);
  if (currency === 'RUB') return val * (rates.RUB || 0.47);
  return val;
}

export function fromUAH(amountUAH: number, targetCurr: CurrencyCode, rates: ExchangeRates): number {
  const val = Number(amountUAH) || 0;
  if (targetCurr === 'USD') return val / (rates.USD || 41.5);
  if (targetCurr === 'EUR') return val / (rates.EUR || 45.2);
  if (targetCurr === 'RUB') return val / (rates.RUB || 0.47);
  return val;
}

export function convertCurrency(
  amount: number,
  fromCurr: CurrencyCode,
  toCurr: CurrencyCode,
  rates: ExchangeRates
): number {
  if (fromCurr === toCurr) return Number(amount) || 0;
  return fromUAH(toUAH(amount, fromCurr, rates), toCurr, rates);
}

export function getCurrencySymbol(curr: CurrencyCode): string {
  if (curr === 'USD') return '$';
  if (curr === 'EUR') return '€';
  if (curr === 'RUB') return '₽';
  return '₴';
}

const FALLBACK_CURRENCIES: CurrencyCode[] = ['USD', 'EUR'];

/**
 * Returns currencies relevant to the selected region (e.g., UA: UAH/USD/EUR,
 * RU: RUB/USD/EUR, US/EU/PL/DE/GB/OTHER: USD/EUR), keeping `preferredCurrency`
 * first when it belongs to the region's currency list.
 */
export function availableCurrenciesForCountry(
  countryId: string,
  preferredCurrency?: CurrencyCode
): CurrencyCode[] {
  const pack = countryById(countryId);
  const baseList =
    pack && Array.isArray(pack.currs) && pack.currs.length > 0
      ? pack.currs
      : FALLBACK_CURRENCIES;
  const ordered: CurrencyCode[] = [];
  const pushUnique = (c: CurrencyCode | undefined) => {
    if (!c || !KNOWN_CURRENCIES.includes(c) || ordered.includes(c)) return;
    if (!baseList.includes(c)) return;
    ordered.push(c);
  };
  pushUnique(preferredCurrency);
  baseList.forEach(pushUnique);
  return ordered.length > 0 ? ordered : [...FALLBACK_CURRENCIES];
}

export function formatPlainNumber(val: number, lang: LangCode): string {
  const absVal = Math.abs(val);
  const hasCents = Math.abs(absVal - Math.round(absVal)) >= 0.005;
  const opts: Intl.NumberFormatOptions = {
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: hasCents ? 2 : 0,
  };
  const loc = lang === 'en' ? 'en-US' : lang === 'uk' ? 'uk-UA' : 'ru-RU';
  return absVal.toLocaleString(loc, opts);
}

export function formatDisplayNumber(
  val: number,
  lang: LangCode,
  targetCurr: CurrencyCode,
  showPlus = false
): string {
  const absVal = Math.abs(val);
  const hasCents = Math.abs(absVal - Math.round(absVal)) >= 0.005;
  const sym = getCurrencySymbol(targetCurr);
  const sign = val < 0 ? '−' : showPlus && val > 0 ? '+' : '';
  const opts: Intl.NumberFormatOptions = {
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: hasCents ? 2 : 0,
  };
  if (lang === 'en') {
    return `${sign}${sym}${absVal.toLocaleString('en-US', opts)}`;
  }
  const loc = lang === 'uk' ? 'uk-UA' : 'ru-RU';
  return `${sign}${absVal.toLocaleString(loc, opts)} ${sym}`;
}

export function formatCompactChartNumber(val: number, targetCurr: CurrencyCode): string {
  const absVal = Math.abs(val);
  const sym = getCurrencySymbol(targetCurr);
  if (absVal >= 1_000_000) {
    const m = absVal / 1_000_000;
    return `${m % 1 === 0 ? m.toFixed(0) : m.toFixed(1)}M${sym}`;
  }
  if (absVal >= 10_000) {
    const k = absVal / 1000;
    return `${k % 1 === 0 ? k.toFixed(0) : k.toFixed(1)}k${sym}`;
  }
  const hasCents = Math.abs(absVal - Math.round(absVal)) >= 0.005 && absVal < 1000;
  return `${hasCents ? absVal.toFixed(2) : Math.round(absVal)}${sym}`;
}

export function formatMoney(
  amountUAH: number,
  lang: LangCode,
  targetCurr: CurrencyCode,
  rates: ExchangeRates,
  showPlus = false
): string {
  const converted = fromUAH(amountUAH, targetCurr, rates);
  return formatDisplayNumber(converted, lang, targetCurr, showPlus);
}

/**
 * Formats an animated money counter based strictly on the real converted target value
 * (so integer amounts like 7 ₴ count 0 → 1 → 2 → ... → 7 without flashing fake kopecks).
 */
export function formatAnimatedMoney(
  targetUAH: number,
  progress: number,
  lang: LangCode,
  targetCurr: CurrencyCode,
  rates: ExchangeRates,
  showPlus = false
): string {
  const converted = fromUAH(targetUAH, targetCurr, rates);
  const animated = computeRealAnimatedAmount(converted, progress);
  return formatDisplayNumber(animated, lang, targetCurr, showPlus);
}

export function formatAnimatedCompactChartNumber(
  targetUAH: number,
  progress: number,
  targetCurr: CurrencyCode,
  rates: ExchangeRates
): string {
  const converted = fromUAH(targetUAH, targetCurr, rates);
  const animated = computeRealAnimatedAmount(converted, progress);
  return formatCompactChartNumber(animated, targetCurr);
}

export function formatOriginalTxAmount(tx: Transaction, lang: LangCode, defaultCurr: CurrencyCode): string {
  const amt = Number(tx.amount) || 0;
  const curr = tx.currency || defaultCurr || 'UAH';
  return formatDisplayNumber(amt, lang, curr, false);
}

export function txAmountUAH(tx: Transaction, rates: ExchangeRates): number {
  const amt = Number(tx.amount);
  if (Number.isFinite(amt) && amt > 0 && tx.currency) {
    return toUAH(amt, tx.currency, rates);
  }
  return Number(tx.amountUAH) || 0;
}

/**
 * Returns a transaction's exact amount in `targetCurr`.
 * If the transaction was originally recorded in `targetCurr`, returns its exact native `amount`
 * with zero conversion or floating-point drift; otherwise converts using current `rates`.
 */
export function txAmountInCurrency(
  tx: Transaction,
  targetCurr: CurrencyCode,
  rates: ExchangeRates
): number {
  const amt = Number(tx.amount);
  const srcCurr: CurrencyCode = tx.currency || 'UAH';
  if (Number.isFinite(amt) && amt > 0) {
    if (srcCurr === targetCurr) return amt;
    return convertCurrency(amt, srcCurr, targetCurr, rates);
  }
  return fromUAH(Number(tx.amountUAH) || 0, targetCurr, rates);
}

export function sumTransactionsInCurrency(
  txs: Transaction[],
  targetCurr: CurrencyCode,
  rates: ExchangeRates
): { income: number; expense: number; net: number } {
  let income = 0;
  let expense = 0;
  txs.forEach((tx) => {
    const val = txAmountInCurrency(tx, targetCurr, rates);
    if (tx.type === 'income') income += val;
    else expense += val;
  });
  return { income, expense, net: income - expense };
}
