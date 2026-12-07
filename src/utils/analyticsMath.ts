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
  const title = String(tx.title || '').trim();
  const rules = [
    { id: 'rent', re: /квартплат|аренд|оренд|rent|квартир|житло/i, en: 'Rent', ru: 'Квартплата', uk: 'Квартплата' },
    { id: 'gas', re: /газ|gas/i, en: 'Gas', ru: 'Газ', uk: 'Газ' },
    { id: 'water', re: /вода|water|водопос|каналіз/i, en: 'Water', ru: 'Вода', uk: 'Вода' },
    { id: 'power', re: /свет|світло|електр|electric|енерг|энерг/i, en: 'Electricity', ru: 'Свет', uk: 'Світло' },
    { id: 'heat', re: /отопл|тепло|heating|опален/i, en: 'Heating', ru: 'Отопление', uk: 'Опалення' },
    { id: 'net', re: /интернет|інтернет|internet|wifi|вайфай/i, en: 'Internet', ru: 'Интернет', uk: 'Інтернет' },
    { id: 'trash', re: /мусор|смітт|waste|вивіз/i, en: 'Waste', ru: 'Мусор', uk: 'Сміття' },
  ];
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
  const name = (cleaned || pickLang(lang, 'No note', 'Без комментария', 'Без коментаря')).slice(0, 42);
  return { id: 't:' + name.toLowerCase(), name };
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

  filteredTx.forEach((tx) => {
    if (!tx.date) return;
    const uah = txAmountUAH(tx, rates);
    const [y, m, d] = tx.date.split('-').map(Number);
    if (!y || !m || !d) return;

    let key = tx.date;
    let label = `${pad2(d)}.${pad2(m)}`;
    let fullLabel = `${pad2(d)}.${pad2(m)}.${y}`;

    if (grouping === 'week') {
      const wk = isoWeekKey(tx.date);
      key = wk.key;
      const [, sm, sd] = wk.startIso.split('-').map(Number);
      const [, em, ed] = wk.endIso.split('-').map(Number);
      label = `${pad2(sd)}.${pad2(sm)}–${pad2(ed)}.${pad2(em)}`;
      fullLabel = `${pad2(sd)}.${pad2(sm)} – ${pad2(ed)}.${pad2(em)}.${y}`;
    } else if (grouping === 'month') {
      key = `${y}-${pad2(m)}`;
      const nom = dict.monthsNomLower[m - 1] || dict.months[m - 1] || key;
      label = nom;
      fullLabel = `${dict.months[m - 1]} ${y}`;
    } else if (grouping === 'year') {
      key = String(y);
      label = String(y);
      fullLabel = String(y);
    }

    const existing = map.get(key);
    if (existing) {
      existing.valueUAH += uah;
    } else {
      map.set(key, { label, fullLabel, valueUAH: uah });
    }
  });

  const keys = [...map.keys()].sort();
  const hasMultipleYears =
    grouping === 'month' && new Set(keys.map((k) => k.slice(0, 4))).size > 1;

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

export interface DrillSeriesResult {
  months: string[];
  monthLabels: string[];
  granularity: 'day' | 'month';
  series: Array<{ id: string; name: string; color: string; values: number[]; total: number }>;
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
 * - Single day: 1 day bucket with only that day's items, lines, and legend definitions
 * - Single month or short range (<= 35 days): day buckets strictly within the selected period
 * - Multi-month range or All Time: month buckets (nominative case) across the period's active months
 *   (falling back to day buckets if all period entries live in 1 month)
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
  isAllTime: boolean
): DrillSeriesResult {
  const scopedPeriodTx = periodTransactions.filter(
    (tx) => tx.type === type && Boolean(tx.date) && (catId === null || tx.category === catId)
  );
  const totalTypePeriodUAH = periodTransactions.reduce(
    (acc, tx) => (tx.type === type ? acc + txAmountUAH(tx, rates) : acc),
    0
  );

  // Strictly build subcategories / line definitions ONLY from the selected period!
  const subMap = subsInCategory(scopedPeriodTx, catId, type, lang);

  const distinctMonths = [...new Set(scopedPeriodTx.map((tx) => tx.date.slice(0, 7)))].sort();
  const distinctDays = [...new Set(scopedPeriodTx.map((tx) => tx.date))].sort();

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

  const ids = [...subMap.keys()];
  const sums: Record<string, number[]> = {};
  ids.forEach((id) => {
    sums[id] = bucketKeys.map(() => 0);
  });

  scopedPeriodTx.forEach((tx) => {
    const info = txSubInfo(tx, lang);
    const key = granularity === 'month' ? tx.date.slice(0, 7) : tx.date;
    const idx = bucketKeys.indexOf(key);
    if (idx < 0 || !sums[info.id]) return;
    sums[info.id][idx] += txAmountUAH(tx, rates);
  });

  const allCats = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES];
  const catMatch = allCats.find((c) => c.id === catId);

  const series = ids
    .map((id, index) => {
      const values = sums[id];
      const total = values.reduce((a, b) => a + b, 0);
      const color =
        ids.length === 1 && catMatch
          ? catMatch.color
          : SUB_COLORS[index % SUB_COLORS.length];
      return {
        id,
        name: subMap.get(id) || id,
        color,
        values,
        total,
      };
    })
    .sort((a, b) => b.total - a.total);

  let periodTotalUAH = 0;
  let entryCount = 0;
  scopedPeriodTx.forEach((tx) => {
    if (focusId && txSubInfo(tx, lang).id !== focusId) return;
    periodTotalUAH += txAmountUAH(tx, rates);
    entryCount += 1;
  });

  let allTimeTotalUAH = 0;
  allTransactions.forEach((tx) => {
    if (tx.type !== type) return;
    if (catId !== null && tx.category !== catId) return;
    if (focusId && txSubInfo(tx, lang).id !== focusId) return;
    allTimeTotalUAH += txAmountUAH(tx, rates);
  });

  const periodSharePct = totalTypePeriodUAH > 0 ? (periodTotalUAH / totalTypePeriodUAH) * 100 : 0;

  return {
    months: bucketKeys,
    monthLabels: bucketLabels,
    granularity,
    series,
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
