import {
  SUB_COLORS,
  getCategoryDisplayName,
} from '../data/constants';
import type {
  CurrencyCode,
  ExchangeRates,
  LangCode,
  PeriodGrouping,
  Transaction,
  TxType,
} from '../types';
import {
  groupTransactionsByPeriod,
  monthTickLabelNominative,
  type PeriodBucket,
} from './analyticsMath';
import { txAmountUAH } from './currency';
import type { CategoryCustomizationState, CustomCategoryDef } from './customCategories';
import { filterTransactionsBySearch } from './operationsSearch';

export interface AnalyticsSearchBucket extends PeriodBucket {
  count: number;
  txIds: string[];
}

export interface AnalyticsSearchSubSeries {
  id: string;
  name: string;
  color: string;
  /** Per-bucket UAH values aligned with `buckets` */
  values: number[];
  totalUAH: number;
  count: number;
  sharePct: number;
}

export interface AnalyticsSearchReport {
  query: string;
  trimmedQuery: string;
  txType: TxType;
  effectiveGrouping: PeriodGrouping;
  matchedTransactions: Transaction[];
  entryCount: number;
  periodTotalUAH: number;
  periodSharePct: number;
  averageUAH: number;
  maxTx: Transaction | null;
  maxTxAmountUAH: number;
  minTx: Transaction | null;
  minTxAmountUAH: number;
  peakBucket: AnalyticsSearchBucket | null;
  allTimeMatchedCount: number;
  allTimeTotalUAH: number;
  oppositePeriodCount: number;
  oppositePeriodTotalUAH: number;
  buckets: AnalyticsSearchBucket[];
  subSeries: AnalyticsSearchSubSeries[];
}

export interface BuildAnalyticsSearchReportParams {
  query: string;
  txType: TxType;
  periodTransactions: Transaction[];
  allTransactions: Transaction[];
  periodTypeTotalUAH: number;
  lang: LangCode;
  displayCurrency: CurrencyCode;
  rates: ExchangeRates;
  grouping: PeriodGrouping | 'auto';
  isAllTime: boolean;
  activeRangeStart: string | null;
  activeRangeEnd: string | null;
  customCategories?: CustomCategoryDef[];
  categoryPrefs?: CategoryCustomizationState;
}

function monthDiff(ymStart: string, ymEnd: string): number {
  const [y1, m1] = ymStart.split('-').map(Number);
  const [y2, m2] = ymEnd.split('-').map(Number);
  if (!y1 || !m1 || !y2 || !m2) return 0;
  return (y2 - y1) * 12 + (m2 - m1);
}

function addMonths(ym: string, offset: number): string {
  const [y, m] = ym.split('-').map(Number);
  const total = y * 12 + (m - 1) + offset;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  return `${ny}-${String(nm).padStart(2, '0')}`;
}

function dayDiff(isoStart: string, isoEnd: string): number {
  const d1 = new Date(`${isoStart}T00:00:00Z`).getTime();
  const d2 = new Date(`${isoEnd}T00:00:00Z`).getTime();
  if (!Number.isFinite(d1) || !Number.isFinite(d2)) return 0;
  return Math.max(0, Math.round((d2 - d1) / 86400000));
}

function bucketKeyForTx(dateIso: string, grouping: PeriodGrouping): string | null {
  if (!dateIso || dateIso.length < 10) return null;
  if (grouping === 'day') return dateIso.slice(0, 10);
  if (grouping === 'month') return dateIso.slice(0, 7);
  if (grouping === 'year') return dateIso.slice(0, 4);
  const d = new Date(`${dateIso.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  const day = d.getUTCDay() || 7;
  const mon = new Date(d);
  mon.setUTCDate(d.getUTCDate() - (day - 1));
  return mon.toISOString().slice(0, 10);
}

export function resolveAutoSearchGrouping(
  matchedTransactions: Transaction[],
  isAllTime: boolean,
  activeRangeStart: string | null,
  activeRangeEnd: string | null
): PeriodGrouping {
  const validDates = matchedTransactions
    .map((tx) => String(tx.date || '').slice(0, 10))
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort();

  if (validDates.length === 0) {
    if (isAllTime) return 'month';
    if (activeRangeStart && activeRangeEnd && dayDiff(activeRangeStart, activeRangeEnd) > 45) {
      return 'month';
    }
    return 'day';
  }

  const first = validDates[0];
  const last = validDates[validDates.length - 1];
  const spanDays = dayDiff(first, last);
  const distinctMonths = new Set(validDates.map((d) => d.slice(0, 7))).size;

  if (!isAllTime && !activeRangeStart && !activeRangeEnd) {
    // Single selected month -> always daily dynamics
    return 'day';
  }

  if (spanDays <= 45 && distinctMonths <= 2) return 'day';
  const spanMonths = monthDiff(first.slice(0, 7), last.slice(0, 7));
  if (spanMonths > 36) return 'year';
  return 'month';
}

function normalizeIndicatorLabel(
  tx: Transaction,
  lang: LangCode
): { key: string; label: string } {
  const rawTitle = String(tx.title || '').trim();
  if (rawTitle) {
    const cleaned = rawTitle.replace(/\s+/g, ' ');
    return {
      key: `t:${cleaned.toLowerCase()}`,
      label: cleaned,
    };
  }
  const catFull = getCategoryDisplayName(tx.category, lang);
  const parts = catFull.trim().split(/\s+/);
  const display = parts.length > 1 ? parts.slice(1).join(' ') : catFull;
  return {
    key: `c:${display.toLowerCase()}`,
    label: display,
  };
}

const typePartitionsCache = new WeakMap<
  Transaction[],
  { expense: Transaction[]; income: Transaction[] }
>();

function getTypePartitions(transactions: Transaction[]): {
  expense: Transaction[];
  income: Transaction[];
} {
  const cached = typePartitionsCache.get(transactions);
  if (cached) return cached;
  const expense: Transaction[] = [];
  const income: Transaction[] = [];
  for (let i = 0; i < transactions.length; i += 1) {
    const tx = transactions[i];
    if (tx.type === 'income') income.push(tx);
    else expense.push(tx);
  }
  const built = { expense, income };
  typePartitionsCache.set(transactions, built);
  return built;
}

/**
 * Pure semantic analytics report builder for custom comment/topic search.
 * Reuses the exact same semantic search engine as OperationsTab (`filterTransactionsBySearch`),
 * scoped to the selected transaction type (`expense` | `income`) and active calendar period,
 * while also computing All-Time totals and opposite-tab hints.
 */
export function buildAnalyticsSearchReport(
  params: BuildAnalyticsSearchReportParams
): AnalyticsSearchReport {
  const {
    query,
    txType,
    periodTransactions,
    allTransactions,
    periodTypeTotalUAH,
    lang,
    displayCurrency,
    rates,
    grouping,
    isAllTime,
    activeRangeStart,
    activeRangeEnd,
    customCategories = [],
    categoryPrefs,
  } = params;

  const trimmedQuery = String(query || '').trim();
  const oppositeType: TxType = txType === 'expense' ? 'income' : 'expense';

  if (!trimmedQuery) {
    return {
      query,
      trimmedQuery: '',
      txType,
      effectiveGrouping: 'day',
      matchedTransactions: [],
      entryCount: 0,
      periodTotalUAH: 0,
      periodSharePct: 0,
      averageUAH: 0,
      maxTx: null,
      maxTxAmountUAH: 0,
      minTx: null,
      minTxAmountUAH: 0,
      peakBucket: null,
      allTimeMatchedCount: 0,
      allTimeTotalUAH: 0,
      oppositePeriodCount: 0,
      oppositePeriodTotalUAH: 0,
      buckets: [],
      subSeries: [],
    };
  }

  const periodParts = getTypePartitions(periodTransactions);
  const periodTypeOnly = txType === 'expense' ? periodParts.expense : periodParts.income;
  const periodOppositeOnly = oppositeType === 'expense' ? periodParts.expense : periodParts.income;
  const allParts = allTransactions === periodTransactions ? periodParts : getTypePartitions(allTransactions);
  const allTypeOnly = txType === 'expense' ? allParts.expense : allParts.income;

  const matchedRaw = filterTransactionsBySearch(
    periodTypeOnly,
    trimmedQuery,
    lang,
    displayCurrency,
    rates
  );

  // Sort matched operations newest-first using fast ASCII comparison on ISO dates/IDs
  const matchedTransactions = [...matchedRaw].sort((a, b) => {
    const da = a.date || '';
    const db = b.date || '';
    if (da !== db) return db < da ? -1 : 1;
    const ia = a.id || '';
    const ib = b.id || '';
    return ia === ib ? 0 : ib < ia ? -1 : 1;
  });

  const allTimeMatched = isAllTime
    ? matchedTransactions
    : filterTransactionsBySearch(
        allTypeOnly,
        trimmedQuery,
        lang,
        displayCurrency,
        rates
      );

  const oppositeMatched = filterTransactionsBySearch(
    periodOppositeOnly,
    trimmedQuery,
    lang,
    displayCurrency,
    rates
  );

  let periodTotalUAH = 0;
  let maxTx: Transaction | null = null;
  let maxTxAmountUAH = 0;
  let minTx: Transaction | null = null;
  let minTxAmountUAH = Infinity;

  for (let i = 0; i < matchedTransactions.length; i += 1) {
    const tx = matchedTransactions[i];
    const uah = txAmountUAH(tx, rates);
    periodTotalUAH += uah;
    if (uah > maxTxAmountUAH || !maxTx) {
      maxTxAmountUAH = uah;
      maxTx = tx;
    }
    if (uah < minTxAmountUAH || !minTx) {
      minTxAmountUAH = uah;
      minTx = tx;
    }
  }
  if (!minTx) minTxAmountUAH = 0;

  let allTimeTotalUAH = 0;
  for (let i = 0; i < allTimeMatched.length; i += 1) {
    allTimeTotalUAH += txAmountUAH(allTimeMatched[i], rates);
  }

  let oppositePeriodTotalUAH = 0;
  for (let i = 0; i < oppositeMatched.length; i += 1) {
    oppositePeriodTotalUAH += txAmountUAH(oppositeMatched[i], rates);
  }

  const entryCount = matchedTransactions.length;
  const averageUAH = entryCount > 0 ? periodTotalUAH / entryCount : 0;
  const periodSharePct =
    periodTypeTotalUAH > 0 ? Math.min(100, (periodTotalUAH / periodTypeTotalUAH) * 100) : 0;

  const effectiveGrouping: PeriodGrouping =
    grouping === 'auto'
      ? resolveAutoSearchGrouping(matchedTransactions, isAllTime, activeRangeStart, activeRangeEnd)
      : grouping;

  const baseBuckets = groupTransactionsByPeriod(matchedTransactions, effectiveGrouping, lang, rates);

  // Map bucket key -> tx metadata
  const bucketMeta = new Map<string, { count: number; txIds: string[]; valueUAH: number }>();
  for (let i = 0; i < matchedTransactions.length; i += 1) {
    const tx = matchedTransactions[i];
    const bKey = bucketKeyForTx(tx.date, effectiveGrouping);
    if (!bKey) continue;
    const prev = bucketMeta.get(bKey) || { count: 0, txIds: [], valueUAH: 0 };
    prev.count += 1;
    prev.txIds.push(tx.id);
    prev.valueUAH += txAmountUAH(tx, rates);
    bucketMeta.set(bKey, prev);
  }

  let buckets: AnalyticsSearchBucket[] = baseBuckets.map((b) => {
    const meta = bucketMeta.get(b.key);
    return {
      ...b,
      count: meta?.count ?? 0,
      txIds: meta?.txIds ?? [],
    };
  });

  // For monthly timelines spanning 2..18 months, fill missing intermediate months with 0
  // so the linear trend accurately reflects silent months instead of compressing time.
  if (effectiveGrouping === 'month' && buckets.length >= 2) {
    const firstKey = buckets[0].key;
    const lastKey = buckets[buckets.length - 1].key;
    const span = monthDiff(firstKey, lastKey);
    if (span >= 1 && span <= 18) {
      const existingByKey = new Map(buckets.map((b) => [b.key, b]));
      const multiYear = firstKey.slice(0, 4) !== lastKey.slice(0, 4);
      const filled: AnalyticsSearchBucket[] = [];
      for (let step = 0; step <= span; step += 1) {
        const ym = addMonths(firstKey, step);
        const existing = existingByKey.get(ym);
        if (existing) {
          filled.push(existing);
        } else {
          filled.push({
            key: ym,
            label: monthTickLabelNominative(ym, lang, multiYear),
            fullLabel: monthTickLabelNominative(ym, lang, true),
            valueUAH: 0,
            count: 0,
            txIds: [],
          });
        }
      }
      buckets = filled;
    }
  }

  let peakBucket: AnalyticsSearchBucket | null = null;
  for (let i = 0; i < buckets.length; i += 1) {
    if (!peakBucket || buckets[i].valueUAH > peakBucket.valueUAH) {
      peakBucket = buckets[i];
    }
  }

  // Build sub-series breakdown by normalized comment/indicator so the user can see
  // every pulled indicator and isolate/hide lines just like in category drilldown!
  const bucketIndexByKey = new Map<string, number>();
  buckets.forEach((b, idx) => bucketIndexByKey.set(b.key, idx));

  const subMap = new Map<
    string,
    {
      label: string;
      values: number[];
      totalUAH: number;
      count: number;
    }
  >();

  for (let i = 0; i < matchedTransactions.length; i += 1) {
    const tx = matchedTransactions[i];
    const bKey = bucketKeyForTx(tx.date, effectiveGrouping);
    const bIdx = bKey !== null ? bucketIndexByKey.get(bKey) : undefined;
    if (bIdx === undefined) continue;
    const uah = txAmountUAH(tx, rates);
    const { key, label } = normalizeIndicatorLabel(tx, lang);
    let entry = subMap.get(key);
    if (!entry) {
      entry = {
        label,
        values: new Array(buckets.length).fill(0),
        totalUAH: 0,
        count: 0,
      };
      subMap.set(key, entry);
    }
    entry.values[bIdx] += uah;
    entry.totalUAH += uah;
    entry.count += 1;
  }

  const sortedSubs = [...subMap.entries()].sort((a, b) => b[1].totalUAH - a[1].totalUAH);
  const subSeries: AnalyticsSearchSubSeries[] = sortedSubs.map(([key, item], idx) => ({
    id: `srch_${idx}_${key.slice(0, 24)}`,
    name: item.label,
    color: SUB_COLORS[idx % SUB_COLORS.length],
    values: item.values,
    totalUAH: item.totalUAH,
    count: item.count,
    sharePct: periodTotalUAH > 0 ? Math.min(100, (item.totalUAH / periodTotalUAH) * 100) : 0,
  }));

  return {
    query,
    trimmedQuery,
    txType,
    effectiveGrouping,
    matchedTransactions,
    entryCount,
    periodTotalUAH,
    periodSharePct,
    averageUAH,
    maxTx,
    maxTxAmountUAH,
    minTx,
    minTxAmountUAH,
    peakBucket,
    allTimeMatchedCount: allTimeMatched.length,
    allTimeTotalUAH,
    oppositePeriodCount: oppositeMatched.length,
    oppositePeriodTotalUAH,
    buckets,
    subSeries,
  };
}
