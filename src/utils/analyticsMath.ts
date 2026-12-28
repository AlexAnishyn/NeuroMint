import { EXPENSE_CATEGORIES, I18N, INCOME_CATEGORIES, pickLang, SUB_COLORS } from '../data/constants';
import type { ExchangeRates, LangCode, PeriodGrouping, Transaction, TxType } from '../types';
import { txAmountUAH } from './currency';

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * Formats a YYYY-MM month key in nominative case (e.g. "август 26" or "август", NEVER "августа")
 */
export function monthTickLabelNominative(ym: string, lang: LangCode, includeYear = false): string {
  const parts = ym.split('-').map(Number);
  if (parts.length < 2 || isNaN(parts[1])) return ym;
  const dict = I18N[lang] || I18N.ru;
  const mIdx = Math.max(0, Math.min(11, parts[1] - 1));
  const name = dict.monthsNomLower[mIdx] || dict.months[mIdx] || ym;
  return includeYear ? `${name} ${String(parts[0]).slice(2)}` : name;
}

function dayTickLabel(iso: string, includeYear = false): string {
  const parts = iso.split('-').map(Number);
  if (parts.length < 3 || isNaN(parts[2])) return iso;
  return includeYear
    ? `${pad2(parts[2])}.${pad2(parts[1])}.${String(parts[0]).slice(2)}`
    : `${pad2(parts[2])}.${pad2(parts[1])}`;
}

export function txSubInfo(tx: Transaction, lang: LangCode): { id: string; name: string } {
  const explicitSvc = String(tx.utilityService || '').trim();
  const title = String(tx.title || '').trim();
  const rules = [
    { id: 'rent', re: /квартплат|аренд|оренд|rent|квартир|житло|осбб|hoa/i, en: 'Rent', ru: 'Квартплата', uk: 'Квартплата' },
    { id: 'gas', re: /газ|gas/i, en: 'Gas', ru: 'Газ', uk: 'Газ' },
    { id: 'water', re: /вод[ауыеойі]?|water|водопос|водоканал|каналіз|канализ/i, en: 'Water', ru: 'Вода', uk: 'Вода' },
    // Heating MUST precede Electricity so "тепловая энергия" / "теплоэнерго" / "прочее (тепловая энергия)"
    // always groups into Heating rather than matching generic "энерг" under Electricity.
    { id: 'heat', re: /отопл|теплов|тепло|heating|опален|котел|батаре/i, en: 'Heating', ru: 'Отопление', uk: 'Опалення' },
    { id: 'power', re: /свет|світл|електр|электр|electric|обленерго|облэнерго|дтек|dtek|yasno|ясно|квт|kwh|енерг|энерг/i, en: 'Electricity', ru: 'Свет', uk: 'Світло' },
    { id: 'net', re: /интернет|інтернет|internet|wifi|вайфай/i, en: 'Internet', ru: 'Интернет', uk: 'Інтернет' },
    { id: 'intercom', re: /домофон|intercom/i, en: 'Intercom', ru: 'Домофон', uk: 'Домофон' },
    { id: 'trash', re: /мусор|смітт|waste|вивіз|вывоз/i, en: 'Waste', ru: 'Мусор', uk: 'Сміття' },
  ];
  if (explicitSvc) {
    for (let i = 0; i < rules.length; i++) {
      if (rules[i].re.test(explicitSvc)) {
        return { id: rules[i].id, name: pickLang(lang, rules[i].en, rules[i].ru, rules[i].uk) };
      }
    }
    const isGenericOther = /^(?:прочее|другое|інше|інші|other)$/i.test(explicitSvc);
    if (!isGenericOther) {
      const cleanSvc = explicitSvc.slice(0, 120);
      return { id: 'svc:' + cleanSvc.toLowerCase(), name: cleanSvc };
    }
  }
  for (let i = 0; i < rules.length; i++) {
    if (rules[i].re.test(title)) {
      return { id: rules[i].id, name: pickLang(lang, rules[i].en, rules[i].ru, rules[i].uk) };
    }
  }
  const cleaned = title
    .replace(/\d+([.,]\d+)?/g, ' ')
    .replace(/грн|uah|usd|eur|rub|₴|₽|\$|€/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const name = (cleaned || pickLang(lang, 'No note', 'Без комментария', 'Без коментаря')).slice(0, 120);
  return { id: 't:' + name.toLowerCase(), name };
}

/**
 * Extracts a normalized sub-category/item descriptor from a transaction's exact title
 * for 2nd-level Utilities drilldowns (e.g., inside "Газ": "Доставка газа", "За сам газ";
 * inside "Вода": "Доставка воды", "Холодная вода", "Горячая вода").
 */
export function txDetailItemInfo(tx: Transaction, lang: LangCode): { id: string; name: string } {
  const rawTitle = String(tx.title || '').trim();
  const cleaned = rawTitle
    .replace(/\d+([.,]\d+)?/g, ' ')
    .replace(/(?:^|\s)(?:грн\.?|uah|usd|eur|rub|₴|₽|\$|€)(?=$|\s|[.,;:])/gi, ' ')
    .replace(/^[-–—:,.;\s]+|[-–—:,.;\s]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const fallback =
    String(tx.utilityService || '').trim() ||
    pickLang(lang, 'No note', 'Без комментария', 'Без коментаря');
  const rawName = (cleaned || fallback).slice(0, 120);
  const displayName = rawName.charAt(0).toUpperCase() + rawName.slice(1);
  return { id: 'd:' + rawName.toLowerCase(), name: displayName };
}

export function subsInCategory(
  transactions: Transaction[],
  catId: string | null,
  type: TxType,
  lang: LangCode
): Map<string, string> {
  const map = new Map<string, string>();
  transactions.forEach((tx) => {
    if (tx.type !== type) return;
    if (catId !== null && tx.category !== catId) return;
    const info = txSubInfo(tx, lang);
    if (!map.has(info.id)) map.set(info.id, info.name);
  });
  return map;
}

export function drillMonthKeysForContext(
  transactions: Transaction[],
  type: TxType,
  catId: string | null,
  activeYear: number,
  activeMonth: number,
  activeRangeStart: string | null,
  activeRangeEnd: string | null,
  isAllTime: boolean
): string[] {
  const set = new Set<string>();
  transactions.forEach((tx) => {
    if (tx.type !== type || !tx.date) return;
    if (catId !== null && tx.category !== catId) return;
    set.add(tx.date.slice(0, 7));
  });

  if (isAllTime && set.size >= 1) {
    return [...set].sort();
  }

  if (activeRangeStart && activeRangeEnd) {
    const [sy, sm] = activeRangeStart.split('-').map(Number);
    const [ey, em] = activeRangeEnd.split('-').map(Number);
    const out: string[] = [];
    const cur = new Date(sy, sm - 1, 1);
    const end = new Date(ey, em - 1, 1);
    let guard = 0;
    while (cur <= end && guard < 48) {
      out.push(`${cur.getFullYear()}-${pad2(cur.getMonth() + 1)}`);
      cur.setMonth(cur.getMonth() + 1);
      guard++;
    }
    if (out.length) return out;
  }

  return [`${activeYear}-${pad2(activeMonth + 1)}`];
}

export interface PeriodBucket {
  key: string;
  label: string;
  fullLabel: string;
  valueUAH: number;
}

function isoWeekKey(iso: string): { key: string; startIso: string; endIso: string } {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const day = dt.getDay() || 7; // Mon=1 .. Sun=7
  const mon = new Date(dt);
  mon.setDate(dt.getDate() - (day - 1));
  const sun = new Date(mon);
  sun.setDate(mon.getDate() + 6);
  const startIso = `${mon.getFullYear()}-${pad2(mon.getMonth() + 1)}-${pad2(mon.getDate())}`;
  const endIso = `${sun.getFullYear()}-${pad2(sun.getMonth() + 1)}-${pad2(sun.getDate())}`;
  return { key: startIso, startIso, endIso };
}

export function groupTransactionsByPeriod(
  filteredTx: Transaction[],
  grouping: PeriodGrouping,
  lang: LangCode,
  rates: ExchangeRates
): PeriodBucket[] {
  const dict = I18N[lang] || I18N.ru;
  const map = new Map<string, { label: string; fullLabel: string; valueUAH: number }>();
  const weekCache = grouping === 'week' ? new Map<string, { key: string; startIso: string; endIso: string }>() : null;

  for (let i = 0; i < filteredTx.length; i += 1) {
    const tx = filteredTx[i];
    const iso = tx.date;
    if (!iso || iso.length < 10) continue;
    const uah = txAmountUAH(tx, rates);

    let key: string;
    let wk: { key: string; startIso: string; endIso: string } | undefined;
    if (grouping === 'month') {
      key = iso.slice(0, 7);
    } else if (grouping === 'year') {
      key = iso.slice(0, 4);
    } else if (grouping === 'day') {
      key = iso.slice(0, 10);
    } else {
      const dayIso = iso.slice(0, 10);
      wk = weekCache!.get(dayIso);
      if (!wk) {
        wk = isoWeekKey(dayIso);
        weekCache!.set(dayIso, wk);
      }
      key = wk.key;
    }

    const existing = map.get(key);
    if (existing) {
      existing.valueUAH += uah;
      continue;
    }

    const y = Number(iso.slice(0, 4));
    const m = Number(iso.slice(5, 7));
    const d = Number(iso.slice(8, 10));
    if (!y || !m || !d) continue;

    let label: string;
    let fullLabel: string;
    if (grouping === 'week' && wk) {
      const sm = wk.startIso.slice(5, 7);
      const sd = wk.startIso.slice(8, 10);
      const em = wk.endIso.slice(5, 7);
      const ed = wk.endIso.slice(8, 10);
      label = `${sd}.${sm}–${ed}.${em}`;
      fullLabel = `${sd}.${sm} – ${ed}.${em}.${y}`;
    } else if (grouping === 'month') {
      const nom = dict.monthsNomLower[m - 1] || dict.months[m - 1] || key;
      label = nom;
      fullLabel = `${dict.months[m - 1]} ${y}`;
    } else if (grouping === 'year') {
      label = key;
      fullLabel = key;
    } else {
      const dd = iso.slice(8, 10);
      const mm = iso.slice(5, 7);
      label = `${dd}.${mm}`;
      fullLabel = `${dd}.${mm}.${y}`;
    }

    map.set(key, { label, fullLabel, valueUAH: uah });
  }

  const keys = [...map.keys()].sort();
  let hasMultipleYears = false;
  if (grouping === 'month' && keys.length > 1) {
    const firstYear = keys[0].slice(0, 4);
    for (let i = 1; i < keys.length; i += 1) {
      if (keys[i].slice(0, 4) !== firstYear) {
        hasMultipleYears = true;
        break;
      }
    }
  }

  return keys.map((key) => {
    const item = map.get(key)!;
    const label =
      grouping === 'month' && hasMultipleYears
        ? monthTickLabelNominative(key, lang, true)
        : item.label;
    return {
      key,
      label,
      fullLabel: item.fullLabel,
      valueUAH: item.valueUAH,
    };
  });
}

export const MAX_VISIBLE_DRILL_SERIES = 5;

export interface DrillSeriesItem {
  id: string;
  name: string;
  color: string;
  values: number[];
  total: number;
  /** Number of distinct sub-items inside this group (enables 2nd-level drilldown when >= 2) */
  subItemCount?: number;
}

export interface DrillSeriesResult {
  months: string[];
  monthLabels: string[];
  granularity: 'day' | 'month';
  /** Top 5 series (plus focused item if outside top 5) for crisp, zero-lag SVG rendering */
  series: DrillSeriesItem[];
  /** Complete sorted list of all unique sub-items in this category for dropdown selection */
  allSeries: DrillSeriesItem[];
  periodTotalUAH: number;
  allTimeTotalUAH: number;
  entryCount: number;
  periodSharePct: number;
}

function rangeSpanDays(startIso: string, endIso: string): number {
  const [sy, sm, sd] = startIso.split('-').map(Number);
  const [ey, em, ed] = endIso.split('-').map(Number);
  const s = new Date(sy, sm - 1, sd).getTime();
  const e = new Date(ey, em - 1, ed).getTime();
  return Math.max(1, Math.round((e - s) / 86400000) + 1);
}

/**
 * Builds category/income drilldown strictly scoped to the selected calendar period (`periodTransactions`):
 * - Single-pass O(N) aggregation using Map bucket index lookup (no lag even on 10,000+ All-Time rows).
 * - Keeps `series` crisp (top 5 + focused series if selected from dropdown) while exposing full `allSeries`.
 */
export function buildDrilldownData(
  allTransactions: Transaction[],
  periodTransactions: Transaction[],
  catId: string | null,
  type: TxType,
  focusId: string | null,
  lang: LangCode,
  rates: ExchangeRates,
  activeYear: number,
  activeMonth: number,
  activeRangeStart: string | null,
  activeRangeEnd: string | null,
  isAllTime: boolean,
  subGroupId: string | null = null
): DrillSeriesResult {
  let totalTypePeriodUAH = 0;
  let totalCategoryPeriodUAH = 0;
  let totalSubGroupPeriodUAH = 0;
  const scopedPeriodTx: Array<{
    tx: Transaction;
    uah: number;
    subId: string;
    subName: string;
    ym: string;
  }> = [];
  const subMap = new Map<string, string>();
  const subDetailSets = new Map<string, Set<string>>();
  const distinctMonthsSet = new Set<string>();
  const distinctDaysSet = new Set<string>();

  for (let i = 0; i < periodTransactions.length; i += 1) {
    const tx = periodTransactions[i];
    if (tx.type !== type) continue;
    const uah = txAmountUAH(tx, rates);
    totalTypePeriodUAH += uah;
    if (!tx.date) continue;
    if (catId !== null && tx.category !== catId) continue;
    totalCategoryPeriodUAH += uah;

    const topInfo = txSubInfo(tx, lang);
    if (subGroupId) {
      if (topInfo.id !== subGroupId) continue;
      totalSubGroupPeriodUAH += uah;
      const detailInfo = txDetailItemInfo(tx, lang);
      if (!subMap.has(detailInfo.id)) subMap.set(detailInfo.id, detailInfo.name);
      const ym = tx.date.slice(0, 7);
      distinctMonthsSet.add(ym);
      distinctDaysSet.add(tx.date);
      scopedPeriodTx.push({ tx, uah, subId: detailInfo.id, subName: detailInfo.name, ym });
    } else {
      if (!subMap.has(topInfo.id)) subMap.set(topInfo.id, topInfo.name);
      const detailInfo = txDetailItemInfo(tx, lang);
      let dSet = subDetailSets.get(topInfo.id);
      if (!dSet) {
        dSet = new Set<string>();
        subDetailSets.set(topInfo.id, dSet);
      }
      dSet.add(detailInfo.id);
      const ym = tx.date.slice(0, 7);
      distinctMonthsSet.add(ym);
      distinctDaysSet.add(tx.date);
      scopedPeriodTx.push({ tx, uah, subId: topInfo.id, subName: topInfo.name, ym });
    }
  }

  const distinctMonths = [...distinctMonthsSet].sort();
  const distinctDays = [...distinctDaysSet].sort();

  const isSingleDay = Boolean(
    !isAllTime && activeRangeStart && activeRangeEnd && activeRangeStart === activeRangeEnd
  );
  const isShortRange = Boolean(
    !isAllTime &&
      activeRangeStart &&
      activeRangeEnd &&
      rangeSpanDays(activeRangeStart, activeRangeEnd) <= 35
  );
  const isSingleMonth = Boolean(!isAllTime && !activeRangeStart && !activeRangeEnd);

  let granularity: 'day' | 'month' = 'day';
  let bucketKeys: string[] = [];
  let bucketLabels: string[] = [];

  if (isSingleDay && activeRangeStart) {
    granularity = 'day';
    bucketKeys = [activeRangeStart];
    bucketLabels = [dayTickLabel(activeRangeStart, false)];
  } else if (isSingleMonth || isShortRange) {
    granularity = 'day';
    if (distinctDays.length > 0) {
      bucketKeys = distinctDays;
      const multiYear = new Set(bucketKeys.map((d) => d.slice(0, 4))).size > 1;
      bucketLabels = bucketKeys.map((d) => dayTickLabel(d, multiYear));
    } else if (activeRangeStart) {
      bucketKeys = [activeRangeStart];
      bucketLabels = [dayTickLabel(activeRangeStart, false)];
    } else {
      const ym = `${activeYear}-${pad2(activeMonth + 1)}`;
      granularity = 'month';
      bucketKeys = [ym];
      bucketLabels = [monthTickLabelNominative(ym, lang, false)];
    }
  } else if (distinctMonths.length >= 2) {
    granularity = 'month';
    bucketKeys = distinctMonths;
    const multiYear = new Set(bucketKeys.map((m) => m.slice(0, 4))).size > 1;
    bucketLabels = bucketKeys.map((m) => monthTickLabelNominative(m, lang, multiYear));
  } else if (distinctDays.length > 0) {
    granularity = 'day';
    bucketKeys = distinctDays;
    const multiYear = new Set(bucketKeys.map((d) => d.slice(0, 4))).size > 1;
    bucketLabels = bucketKeys.map((d) => dayTickLabel(d, multiYear));
  } else {
    granularity = 'month';
    const fallbackYm = `${activeYear}-${pad2(activeMonth + 1)}`;
    bucketKeys = [fallbackYm];
    bucketLabels = [monthTickLabelNominative(fallbackYm, lang, false)];
  }

  const bucketIndex = new Map<string, number>();
  for (let i = 0; i < bucketKeys.length; i += 1) {
    bucketIndex.set(bucketKeys[i], i);
  }

  const bucketCount = bucketKeys.length;
  const sums = new Map<string, number[]>();
  const totals = new Map<string, number>();

  let periodTotalUAH = 0;
  let entryCount = 0;

  for (let i = 0; i < scopedPeriodTx.length; i += 1) {
    const item = scopedPeriodTx[i];
    const key = granularity === 'month' ? item.ym : item.tx.date;
    const idx = bucketIndex.get(key);
    if (idx !== undefined) {
      let arr = sums.get(item.subId);
      if (!arr) {
        arr = new Array<number>(bucketCount).fill(0);
        sums.set(item.subId, arr);
      }
      arr[idx] += item.uah;
      totals.set(item.subId, (totals.get(item.subId) || 0) + item.uah);
    }
    if (!focusId || item.subId === focusId) {
      periodTotalUAH += item.uah;
      entryCount += 1;
    }
  }

  const allCats = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES];
  const catMatch = allCats.find((c) => c.id === catId);

  const ids = [...subMap.keys()];
  const allSeries: DrillSeriesItem[] = ids
    .map((id) => ({
      id,
      name: subMap.get(id) || id,
      color: '',
      values: sums.get(id) || new Array<number>(bucketCount).fill(0),
      total: totals.get(id) || 0,
      subItemCount: subGroupId ? 1 : subDetailSets.get(id)?.size || 1,
    }))
    .sort((a, b) => b.total - a.total)
    .map((item, idx) => ({
      ...item,
      color:
        ids.length === 1 && catMatch
          ? catMatch.color
          : SUB_COLORS[idx % SUB_COLORS.length],
    }));

  // Keep SVG chart series capped to top 5 (and include focused item if user picked one from dropdown)
  let chartSeries: DrillSeriesItem[];
  if (allSeries.length <= MAX_VISIBLE_DRILL_SERIES) {
    chartSeries = allSeries;
  } else {
    const top = allSeries.slice(0, MAX_VISIBLE_DRILL_SERIES);
    if (focusId && !top.some((s) => s.id === focusId)) {
      const focused = allSeries.find((s) => s.id === focusId);
      chartSeries = focused ? [...top, focused] : top;
    } else {
      chartSeries = top;
    }
  }

  let allTimeTotalUAH = 0;
  if (isAllTime) {
    allTimeTotalUAH = periodTotalUAH;
  } else {
    for (let i = 0; i < allTransactions.length; i += 1) {
      const tx = allTransactions[i];
      if (tx.type !== type) continue;
      if (catId !== null && tx.category !== catId) continue;
      if (subGroupId) {
        if (txSubInfo(tx, lang).id !== subGroupId) continue;
        if (focusId && txDetailItemInfo(tx, lang).id !== focusId) continue;
      } else if (focusId && txSubInfo(tx, lang).id !== focusId) {
        continue;
      }
      allTimeTotalUAH += txAmountUAH(tx, rates);
    }
  }

  const shareDenominator = subGroupId
    ? focusId
      ? totalSubGroupPeriodUAH
      : totalCategoryPeriodUAH
    : totalTypePeriodUAH;
  const periodSharePct = shareDenominator > 0 ? (periodTotalUAH / shareDenominator) * 100 : 0;

  return {
    months: bucketKeys,
    monthLabels: bucketLabels,
    granularity,
    series: chartSeries,
    allSeries,
    periodTotalUAH,
    allTimeTotalUAH,
    entryCount,
    periodSharePct,
  };
}

/**
 * Generates a smooth monotone cubic Bezier SVG path that never overshoots below baseline.
 */
export function buildSmoothLinePath(pts: Array<{ x: number; y: number }>, maxY: number): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) {
    const p0 = pts[i - 1];
    const p1 = pts[i];
    const dx = p1.x - p0.x;
    const c1x = p0.x + dx * 0.42;
    const c2x = p0.x + dx * 0.58;
    const c1y = Math.min(maxY, p0.y);
    const c2y = Math.min(maxY, p1.y);
    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}
