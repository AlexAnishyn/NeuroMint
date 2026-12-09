import { extractCategoryEmojiAndText, getCategoryDisplayName } from '../data/constants';
import type { CurrencyCode, ExchangeRates, LangCode, Transaction } from '../types';
import { convertCurrency, getCurrencySymbol, txAmountUAH } from './currency';

/**
 * Normalizes text for tolerant multilingual search (RU / UK / EN).
 */
export function normalizeSearchText(input: string): string {
  return String(input || '')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/ї/g, 'и')
    .replace(/і/g, 'и')
    .replace(/є/g, 'е')
    .replace(/[^\p{L}\p{N}.,><=+\-/\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Computes bounded Levenshtein distance; returns `maxDist + 1` early if exceeded.
 */
function boundedEditDistance(a: string, b: string, maxDist: number): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > maxDist) return maxDist + 1;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  let prev = new Array<number>(b.length + 1);
  let curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j += 1) prev[j] = j;

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    let rowMin = curr[0];
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= b.length; j += 1) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      const val = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      curr[j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return maxDist + 1;
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }
  return prev[b.length];
}

function tokenMatchesWord(token: string, word: string): boolean {
  if (!token || !word) return false;
  if (word.includes(token)) return true;

  // Tolerate Russian/Ukrainian inflection endings (e.g. "квартиру" <-> "квартира", "продуктов" <-> "продукты")
  if (token.length >= 5 && word.length >= 4) {
    const stemLen = token.length >= 7 ? token.length - 2 : token.length - 1;
    const stem = token.slice(0, stemLen);
    if (stem.length >= 4 && word.startsWith(stem)) return true;
  }

  // Tolerate 1-2 character typos for words >= 4 chars
  if (token.length >= 4 && word.length >= 4) {
    const maxDist = token.length >= 7 ? 2 : 1;
    if (boundedEditDistance(token, word, maxDist) <= maxDist) return true;
    // Also check prefix window when searching a slightly mistyped stem of a longer word
    if (word.length > token.length + 1) {
      const prefix = word.slice(0, token.length);
      if (boundedEditDistance(token, prefix, 1) <= 1) return true;
    }
  }

  return false;
}

function parseNumericComparison(token: string): { op: '>' | '>=' | '<' | '<='; value: number } | null {
  const m = token.match(/^(>=|<=|>|<)(\d+(?:[.,]\d+)?)$/);
  if (!m) return null;
  const val = Number(m[2].replace(',', '.'));
  if (!Number.isFinite(val)) return null;
  return { op: m[1] as '>' | '>=' | '<' | '<=', value: val };
}

function buildSearchFields(
  tx: Transaction,
  lang: LangCode,
  displayCurrency: CurrencyCode,
  rates: ExchangeRates
): {
  fullText: string;
  words: string[];
  origAmount: number;
  displayAmount: number;
  amountStrings: string[];
} {
  const catRu = getCategoryDisplayName(tx.category, 'ru');
  const catUk = getCategoryDisplayName(tx.category, 'uk');
  const catEn = getCategoryDisplayName(tx.category, 'en');
  const { label: catActive } = extractCategoryEmojiAndText(tx.category, lang);

  const origAmount = Math.abs(Number(tx.amount) || 0);
  const amountUAH = txAmountUAH(tx, rates);
  const displayAmount = Math.abs(convertCurrency(amountUAH, 'UAH', displayCurrency, rates));

  const typeHints =
    tx.type === 'income'
      ? 'доход доходы дохід доходи поступление зарплата income plus +'
      : 'расход расходы витрата витрати трата траты покупка expense minus -';

  const currSymbol = getCurrencySymbol(tx.currency);
  const displaySymbol = getCurrencySymbol(displayCurrency);

  // Date variations: YYYY-MM-DD, DD.MM.YYYY, DD.MM
  const dateParts = (tx.date || '').split('-');
  const dateAliases =
    dateParts.length === 3
      ? `${tx.date} ${dateParts[2]}.${dateParts[1]}.${dateParts[0]} ${dateParts[2]}.${dateParts[1]}`
      : tx.date || '';

  const amountStrings = [
    String(Math.round(origAmount)),
    origAmount.toFixed(2).replace(/\.00$/, ''),
    String(Math.round(displayAmount)),
    displayAmount.toFixed(2).replace(/\.00$/, ''),
  ];

  const rawCombined = [
    tx.title || '',
    tx.category || '',
    catActive,
    catRu,
    catUk,
    catEn,
    tx.currency,
    currSymbol,
    displayCurrency,
    displaySymbol,
    typeHints,
    dateAliases,
    ...amountStrings,
  ].join(' ');

  const fullText = normalizeSearchText(rawCombined);
  const words = fullText
    .split(/[\s.,/+\-]+/)
    .map((w) => w.trim())
    .filter(Boolean);

  return {
    fullText,
    words,
    origAmount,
    displayAmount,
    amountStrings,
  };
}

/**
 * Filters a list of transactions (already scoped to the active calendar period)
 * using flexible, typo-tolerant, multi-token matching over comments, categories,
 * amounts, currencies, types, and dates.
 */
export function filterTransactionsBySearch(
  transactions: Transaction[],
  rawQuery: string,
  lang: LangCode,
  displayCurrency: CurrencyCode,
  rates: ExchangeRates
): Transaction[] {
  const normalized = normalizeSearchText(rawQuery);
  if (!normalized) return transactions;

  // Collapse space-separated thousands like "14 000" -> "14000" before splitting into tokens
  const collapsedNumbers = normalized.replace(/(\d)\s+(?=\d{3}\b)/g, '$1');
  const tokens = collapsedNumbers.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return transactions;

  return transactions.filter((tx) => {
    const fields = buildSearchFields(tx, lang, displayCurrency, rates);

    return tokens.every((token) => {
      // 1. Numeric range filter (>5000, <=1000)
      const cmp = parseNumericComparison(token);
      if (cmp) {
        const check = (n: number) => {
          if (cmp.op === '>') return n > cmp.value;
          if (cmp.op === '>=') return n >= cmp.value;
          if (cmp.op === '<') return n < cmp.value;
          return n <= cmp.value;
        };
        return check(fields.origAmount) || check(fields.displayAmount);
      }

      // 2. Pure numeric token: match against original or converted amount strings or date digits
      const cleanNum = token.replace(',', '.');
      if (/^\d+(?:\.\d+)?$/.test(cleanNum)) {
        if (fields.amountStrings.some((s) => s.includes(cleanNum))) return true;
        if (fields.fullText.includes(cleanNum)) return true;
        return false;
      }

      // 3. Direct substring match on full normalized corpus
      if (fields.fullText.includes(token)) return true;

      // 4. Fuzzy word match (inflections + 1-2 char typo tolerance)
      return fields.words.some((word) => tokenMatchesWord(token, word));
    });
  });
}
