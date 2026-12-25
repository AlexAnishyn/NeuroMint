import { I18N, SUB_COLORS, UTILITIES_CATEGORY_ID, pickLang } from '../data/constants';
import type {
  CombinedUtilityEntry,
  CurrencyCode,
  ExchangeRates,
  LangCode,
  PeriodGrouping,
  Transaction,
  UtilityPayerFilter,
  UtilityRecord,
  UtilityServiceDef,
} from '../types';
import {
  groupTransactionsByPeriod,
  monthTickLabelNominative,
  pad2,
  type PeriodBucket,
} from './analyticsMath';
import { convertCurrency, fromUAH, toUAH, txAmountUAH } from './currency';
import {
  buildCrossScriptIndex,
  buildQueryTokenVariants,
  tokenMatchesCrossScriptIndex,
  type CrossScriptIndex,
} from './crossScriptSearch';
import { queryMiniSearchCandidates } from './fastSearchIndex';
import { parseVoiceTransactions } from './voiceParser';

export const STORAGE_KEY_UTILITIES = 'my_budget_utilities_v1';
export const STORAGE_KEY_UTILITY_SERVICES = 'my_budget_utility_services_v1';

export interface UtilityPeriodScope {
  isAllTime: boolean;
  activeYear: number;
  activeMonth: number;
  activeRangeStart: string | null;
  activeRangeEnd: string | null;
}

export interface UtilityServiceOption {
  key: string;
  label: string;
  icon: string;
  count: number;
  totalUAH: number;
}

export interface UtilityTrendPoint {
  key: string;
  label: string;
  fullLabel: string;
  valueUAH: number;
  isCurrent: boolean;
}

export interface UtilityTrendResult {
  points: UtilityTrendPoint[];
  mode: 'month' | 'day';
  currentTotalUAH: number;
  prevTotalUAH: number;
  deltaPct: number | null;
  entryCount: number;
}

export function utilityAmountUAH(item: UtilityRecord, rates: ExchangeRates): number {
  const amt = Number(item.amount);
  if (Number.isFinite(amt) && amt > 0 && item.currency) {
    return toUAH(amt, item.currency, rates);
  }
  return Number(item.amountUAH) || 0;
}

export function utilityAmountInCurrency(
  item: UtilityRecord,
  targetCurr: CurrencyCode,
  rates: ExchangeRates
): number {
  const amt = Number(item.amount);
  const srcCurr: CurrencyCode = item.currency || 'UAH';
  if (Number.isFinite(amt) && amt > 0) {
    if (srcCurr === targetCurr) return amt;
    return convertCurrency(amt, srcCurr, targetCurr, rates);
  }
  return fromUAH(Number(item.amountUAH) || 0, targetCurr, rates);
}

export function getUtilityIcon(title: string): string {
  const low = String(title || '').toLowerCase();
  if (/свет|світло|електр|электр|electric|power|дтек|dtek|yasno|ясно|квт/.test(low)) return '⚡';
  if (/газ|gas|нафтогаз|naftogaz/.test(low)) return '🔥';
  if (/вод|water|водоканал|каналіз|канализ|куб/.test(low)) return '💧';
  if (/отопл|опален|тепло|heat|батаре/.test(low)) return '🌡️';
  if (/интернет|інтернет|internet|wifi|вайфай|связь|звʼязок|телеком|тв|tv/.test(low)) return '🌐';
  if (/квартплат|осбб|осб|жэк|жек|управ|содержан|утриман|жиль|житл|аренд|оренд|rent|дом|будин/.test(low)) return '🏠';
  if (/мусор|смітт|вивіз|вывоз|waste|trash/.test(low)) return '🗑️';
  if (/домофон|охран|охорон|сигнал|лифт|ліфт|парк/.test(low)) return '🔑';
  return '💡';
}

export function normalizeUtilityServiceKey(title: string): string {
  const cleaned = String(title || '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
  return cleaned || 'utility';
}

export function sanitizeUtilityRecord(
  raw: unknown,
  rates: ExchangeRates,
  fallbackDate: string,
  defaultCurrency: CurrencyCode = 'UAH',
  fallbackIdx = 0
): UtilityRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const amount = Math.round(Math.abs(Number(r.amount) || 0) * 100) / 100;
  if (!(amount > 0)) return null;

  const currRaw = String(r.currency || defaultCurrency).toUpperCase();
  const currency: CurrencyCode =
    currRaw === 'USD' || currRaw === 'EUR' || currRaw === 'RUB' || currRaw === 'UAH'
      ? currRaw
      : defaultCurrency;

  const date =
    typeof r.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.date)
      ? r.date
      : fallbackDate;

  const title =
    typeof r.title === 'string' && r.title.trim()
      ? r.title.trim().slice(0, 80)
      : 'Коммуналка';

  const service =
    typeof r.service === 'string' && r.service.trim()
      ? r.service.trim().slice(0, 48)
      : undefined;

  const note =
    typeof r.note === 'string' && r.note.trim()
      ? r.note.trim().slice(0, 140)
      : undefined;

  const id =
    typeof r.id === 'string' && r.id.trim()
      ? r.id.trim()
      : `util_${Date.now()}_${fallbackIdx}_${Math.random().toString(36).slice(2, 6)}`;

  const rawUah = Number(r.amountUAH);
  const amountUAH = Number.isFinite(rawUah) && rawUah > 0 ? rawUah : toUAH(amount, currency, rates);

  return {
    id,
    title,
    ...(service ? { service } : {}),
    amount,
    currency,
    amountUAH,
    date,
    note,
  };
}

export function loadUtilities(): UtilityRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_UTILITIES);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const today = new Date();
    const fallbackDate = `${today.getFullYear()}-${pad2(today.getMonth() + 1)}-${pad2(today.getDate())}`;
    const defaultRates: ExchangeRates = { USD: 41.5, EUR: 45.2, RUB: 0.47 };
    const out: UtilityRecord[] = [];
    for (let i = 0; i < parsed.length; i += 1) {
      const rec = sanitizeUtilityRecord(parsed[i], defaultRates, fallbackDate, 'UAH', i);
      if (rec) out.push(rec);
    }
    return out;
  } catch {
    return [];
  }
}

export function saveUtilities(list: UtilityRecord[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_UTILITIES, JSON.stringify(list));
  } catch {
    // ignore storage quota errors
  }
}

export function filterUtilitiesByPeriod(
  list: UtilityRecord[],
  scope: UtilityPeriodScope
): UtilityRecord[] {
  if (scope.isAllTime) return list;
  if (scope.activeRangeStart && scope.activeRangeEnd) {
    return list.filter(
      (item) => item.date >= scope.activeRangeStart! && item.date <= scope.activeRangeEnd!
    );
  }
  const ym = `${scope.activeYear}-${pad2(scope.activeMonth + 1)}`;
  return list.filter((item) => item.date && item.date.startsWith(ym));
}

export function filterUtilitiesBySearch(
  list: UtilityRecord[],
  query: string,
  displayCurrency: CurrencyCode,
  rates: ExchangeRates
): UtilityRecord[] {
  const q = query.trim().toLowerCase();
  if (!q) {
    return [...list].sort(
      (a, b) => (b.date || '').localeCompare(a.date || '') || b.id.localeCompare(a.id)
    );
  }
  const tokens = q.split(/\s+/).filter(Boolean);
  return list
    .filter((item) => {
      const converted = Math.round(utilityAmountInCurrency(item, displayCurrency, rates));
      const haystack = `${item.title} ${item.service || ''} ${item.note || ''} ${item.date} ${item.amount} ${item.currency} ${converted}`.toLowerCase();
      return tokens.every((tok) => haystack.includes(tok));
    })
    .sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.id.localeCompare(a.id));
}

export function extractUniqueUtilityServices(
  list: UtilityRecord[],
  rates: ExchangeRates
): UtilityServiceOption[] {
  const map = new Map<string, UtilityServiceOption>();
  for (let i = 0; i < list.length; i += 1) {
    const item = list[i];
    const key = normalizeUtilityServiceKey(item.title);
    const uah = utilityAmountUAH(item, rates);
    const existing = map.get(key);
    if (existing) {
      existing.count += 1;
      existing.totalUAH += uah;
    } else {
      map.set(key, {
        key,
        label: item.title.trim(),
        icon: getUtilityIcon(item.title),
        count: 1,
        totalUAH: uah,
      });
    }
  }
  return [...map.values()].sort((a, b) => b.count - a.count || b.totalUAH - a.totalUAH);
}

function isoRangeSpanDays(startIso: string, endIso: string): number {
  const [sy, sm, sd] = startIso.split('-').map(Number);
  const [ey, em, ed] = endIso.split('-').map(Number);
  const s = new Date(sy, sm - 1, sd).getTime();
  const e = new Date(ey, em - 1, ed).getTime();
  return Math.max(1, Math.round((e - s) / 86400000) + 1);
}

function shiftIsoDate(iso: string, deltaDays: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + deltaDays);
  return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
}

/**
 * Builds the dynamic spending timeline for the Utilities hero SVG line chart:
 * - Single month / All Time -> smooth monthly progression (last 6 months up to active month,
 *   or full span of recorded months on All Time) so utility trends are always readable.
 * - Custom short date range (<= 45 days) -> daily progression with previous-period delta %.
 */
export function buildUtilityTrendSeries(
  allUtilities: UtilityRecord[],
  scopedUtilities: UtilityRecord[],
  scope: UtilityPeriodScope,
  serviceKey: string | null,
  lang: LangCode,
  rates: ExchangeRates,
  services?: UtilityServiceDef[]
): UtilityTrendResult {
  const dict = I18N[lang] || I18N.ru;
  const svcList = services && services.length > 0 ? services : getDefaultUtilityServices(lang);
  const matchesService = (item: UtilityRecord) =>
    !serviceKey ||
    getUtilityServiceMeta(item.title, svcList, 0, item.service).key === serviceKey;

  const allFiltered = allUtilities.filter(matchesService);
  const scopedFiltered = scopedUtilities.filter(matchesService);

  let currentTotalUAH = 0;
  for (let i = 0; i < scopedFiltered.length; i += 1) {
    currentTotalUAH += utilityAmountUAH(scopedFiltered[i], rates);
  }

  const isCustomShortRange = Boolean(
    !scope.isAllTime &&
      scope.activeRangeStart &&
      scope.activeRangeEnd &&
      isoRangeSpanDays(scope.activeRangeStart, scope.activeRangeEnd) <= 45
  );

  if (isCustomShortRange && scope.activeRangeStart && scope.activeRangeEnd) {
    const span = isoRangeSpanDays(scope.activeRangeStart, scope.activeRangeEnd);
    const prevEnd = shiftIsoDate(scope.activeRangeStart, -1);
    const prevStart = shiftIsoDate(prevEnd, -(span - 1));

    let prevTotalUAH = 0;
    for (let i = 0; i < allFiltered.length; i += 1) {
      const item = allFiltered[i];
      if (item.date >= prevStart && item.date <= prevEnd) {
        prevTotalUAH += utilityAmountUAH(item, rates);
      }
    }

    const byDay = new Map<string, number>();
    for (let i = 0; i < scopedFiltered.length; i += 1) {
      const item = scopedFiltered[i];
      byDay.set(item.date, (byDay.get(item.date) || 0) + utilityAmountUAH(item, rates));
    }

    const keys = [...byDay.keys()].sort();
    if (keys.length === 0) {
      keys.push(scope.activeRangeStart);
      if (scope.activeRangeEnd !== scope.activeRangeStart) keys.push(scope.activeRangeEnd);
    }

    const points: UtilityTrendPoint[] = keys.map((iso) => {
      const [y, m, d] = iso.split('-').map(Number);
      return {
        key: iso,
        label: `${pad2(d)}.${pad2(m)}`,
        fullLabel: `${pad2(d)}.${pad2(m)}.${y}`,
        valueUAH: byDay.get(iso) || 0,
        isCurrent: true,
      };
    });

    const deltaPct =
      prevTotalUAH > 0 && scopedFiltered.length > 0
        ? Math.round(((currentTotalUAH - prevTotalUAH) / prevTotalUAH) * 100)
        : null;

    return {
      points,
      mode: 'day',
      currentTotalUAH,
      prevTotalUAH,
      deltaPct,
      entryCount: scopedFiltered.length,
    };
  }

  // Monthly progression
  const byMonth = new Map<string, number>();
  for (let i = 0; i < allFiltered.length; i += 1) {
    const item = allFiltered[i];
    if (!item.date || item.date.length < 7) continue;
    const ym = item.date.slice(0, 7);
    byMonth.set(ym, (byMonth.get(ym) || 0) + utilityAmountUAH(item, rates));
  }

  const activeYm = `${scope.activeYear}-${pad2(scope.activeMonth + 1)}`;
  const prevMonthDt = new Date(scope.activeYear, scope.activeMonth - 1, 1);
  const prevYm = `${prevMonthDt.getFullYear()}-${pad2(prevMonthDt.getMonth() + 1)}`;

  let monthKeys: string[] = [];
  if (scope.isAllTime) {
    const recorded = [...byMonth.keys()].sort();
    if (recorded.length >= 2) {
      // Cap to latest 12 months if huge history so SVG stays super clean
      monthKeys = recorded.slice(-12);
    } else {
      const anchor = recorded[0] ? recorded[0].split('-').map(Number) : [scope.activeYear, scope.activeMonth + 1];
      const baseY = anchor[0] || scope.activeYear;
      const baseM = (anchor[1] || scope.activeMonth + 1) - 1;
      for (let offset = -5; offset <= 0; offset += 1) {
        const dt = new Date(baseY, baseM + offset, 1);
        monthKeys.push(`${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}`);
      }
    }
  } else if (scope.activeRangeStart && scope.activeRangeEnd) {
    const [sy, sm] = scope.activeRangeStart.split('-').map(Number);
    const [ey, em] = scope.activeRangeEnd.split('-').map(Number);
    const cur = new Date(sy, sm - 1, 1);
    const end = new Date(ey, em - 1, 1);
    let guard = 0;
    while (cur <= end && guard < 18) {
      monthKeys.push(`${cur.getFullYear()}-${pad2(cur.getMonth() + 1)}`);
      cur.setMonth(cur.getMonth() + 1);
      guard += 1;
    }
  } else {
    // Single month view: show 6-month trajectory ending at the active month
    for (let offset = -5; offset <= 0; offset += 1) {
      const dt = new Date(scope.activeYear, scope.activeMonth + offset, 1);
      monthKeys.push(`${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}`);
    }
  }

  const hasMultiYear = new Set(monthKeys.map((k) => k.slice(0, 4))).size > 1;
  const points: UtilityTrendPoint[] = monthKeys.map((ym) => {
    const [y, m] = ym.split('-').map(Number);
    const mIdx = Math.max(0, Math.min(11, (m || 1) - 1));
    return {
      key: ym,
      label: monthTickLabelNominative(ym, lang, hasMultiYear),
      fullLabel: `${dict.months[mIdx]} ${y}`,
      valueUAH: byMonth.get(ym) || 0,
      isCurrent: scope.isAllTime ? ym === monthKeys[monthKeys.length - 1] : ym === activeYm,
    };
  });

  let prevTotalUAH = 0;
  let deltaPct: number | null = null;
  if (scope.isAllTime) {
    if (points.length >= 2) {
      const lastVal = points[points.length - 1].valueUAH;
      const prevVal = points[points.length - 2].valueUAH;
      prevTotalUAH = prevVal;
      if (prevVal > 0) {
        deltaPct = Math.round(((lastVal - prevVal) / prevVal) * 100);
      }
    }
  } else if (!scope.activeRangeStart) {
    prevTotalUAH = byMonth.get(prevYm) || 0;
    if (prevTotalUAH > 0 && scopedFiltered.length > 0) {
      deltaPct = Math.round(((currentTotalUAH - prevTotalUAH) / prevTotalUAH) * 100);
    }
  }

  return {
    points,
    mode: 'month',
    currentTotalUAH,
    prevTotalUAH,
    deltaPct,
    entryCount: scopedFiltered.length,
  };
}

export interface UtilityVoiceDraft {
  title: string;
  service?: string;
  amount: number;
  currency: CurrencyCode;
  amountUAH: number;
  date: string;
  note?: string;
}

const UTILITY_SYNONYM_GROUPS: Array<{ icon: string; serviceId: string; pattern: RegExp }> = [
  {
    icon: '🌡️',
    serviceId: 'svc_heating',
    pattern: /(отоплен|опален|теплов|тепло|heat|котел|батаре)/i,
  },
  {
    icon: '⚡',
    serviceId: 'svc_electricity',
    pattern: /(свет|света|свету|світл|електр|электр|electric|power|обленерго|облэнерго|дтек|dtek|yasno|ясно|квт)/i,
  },
  {
    icon: '🔥',
    serviceId: 'svc_gas',
    pattern: /(?:^|[\s,.;])(газ[ауеоміы]?|газо[а-яёіїєґ]*|gas|нафтогаз|naftogaz|облгаз|міськгаз|горгаз)(?=$|[\s,.;])/i,
  },
  {
    icon: '💧',
    serviceId: 'svc_water',
    pattern: /(вод[ауыеойі]?|водо[а-яёіїєґ]*|water|водоканал|каналіз|канализ)/i,
  },
  {
    icon: '🌐',
    serviceId: 'svc_internet',
    pattern: /(интернет|інтернет|internet|wifi|вайфай|связ|звʼяз|зв'яз|телеком)/i,
  },
  {
    icon: '🏠',
    serviceId: 'svc_rent_hoa',
    pattern: /(квартплат|осбб|осб|жэк|жек|управ|содержан|утриман|жиль|житл|аренд|оренд|hoa|rent)/i,
  },
  {
    icon: '🔑',
    serviceId: 'svc_intercom',
    pattern: /(домофон|intercom)/i,
  },
  {
    icon: '🗑️',
    serviceId: 'svc_waste',
    pattern: /(мусор|смітт|вивіз|вывоз|waste|trash)/i,
  },
];

function stemUtilityToken(word: string): string {
  const low = word.trim().toLowerCase();
  if (low.length <= 3) return low;
  if (/[аяоеуюыиіїє]$/.test(low)) {
    return low.slice(0, -1);
  }
  return low;
}

/**
 * Detects the best matching configured utility service category for a spoken/typed phrase
 * (e.g. "Распределение газа" -> 🔥 Газ, "Горячая вода" -> 💧 Вода, "Электроэнергия" -> ⚡ Свет)
 * WITHOUT modifying the original comment text.
 */
export function detectUtilityService(
  rawTitle: string,
  services?: UtilityServiceDef[],
  lang: LangCode = 'ru'
): UtilityServiceDef | null {
  const cleaned = String(rawTitle || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return null;

  const list = services && services.length > 0 ? services : getDefaultUtilityServices(lang);
  const low = cleaned.toLowerCase();

  // 1. Direct case-insensitive exact match against configured services
  const exact = list.find((s) => s.label.trim().toLowerCase() === low);
  if (exact) return exact;

  // 2. Token-level stem match against configured services (supports inflections & custom services)
  const tokens = low
    .replace(/[,.;:!?()"'«»\-–—_]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3);

  if (tokens.length > 0) {
    const tokenMatch = list.find((s) => {
      const sTokens = s.label
        .trim()
        .toLowerCase()
        .replace(/[,.;:!?()"'«»\-–—_]+/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 3);
      if (sTokens.length === 0) return false;
      return sTokens.some((st) => {
        const stStem = stemUtilityToken(st);
        return tokens.some((tok) => {
          const tokStem = stemUtilityToken(tok);
          return tok === st || tok.startsWith(stStem) || st === tokStem;
        });
      });
    });
    if (tokenMatch) return tokenMatch;
  }

  // 3. Known semantic synonyms (e.g. "электроэнергия" -> "Свет", "водоканал" -> "Вода", "облгаз" -> "Газ")
  for (let i = 0; i < UTILITY_SYNONYM_GROUPS.length; i += 1) {
    const grp = UTILITY_SYNONYM_GROUPS[i];
    if (grp.pattern.test(cleaned)) {
      const target =
        list.find((s) => s.id === grp.serviceId) ||
        list.find((s) => s.icon === grp.icon);
      if (target) return target;
    }
  }

  return null;
}

/**
 * Matches a spoken/typed utility title to a configured utility service label.
 */
export function matchUtilityServiceTitle(
  rawTitle: string,
  services?: UtilityServiceDef[],
  lang: LangCode = 'ru'
): string {
  const detected = detectUtilityService(rawTitle, services, lang);
  if (detected) return detected.label;

  const cleaned = String(rawTitle || '')
    .replace(/^(?:коммуналк[ауие]?|комуналк[ауие]?|оплат[ауи]|плат[еёі]ж|услуг[аи]?|послуг[аи]?|за|на|по)\s+/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) {
    return pickLang(lang, 'Utility payment', 'Коммунальный платёж', 'Комунальний платіж');
  }
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

/**
 * Parses natural spoken or typed utility phrases (e.g. "Распределение газа 300, горячая вода 420")
 * into UtilityVoiceDraft items:
 * - `title` ALWAYS preserves exactly what the user spoke/typed (never replaced with a short label)
 * - `service` holds the auto-detected utility service category (e.g. "Газ", "Вода", "Свет")
 */
export function parseVoiceUtilityRecords(
  transcript: string,
  opts: {
    defaultCurrency: CurrencyCode;
    activeYear: number;
    activeMonth: number;
    rates: ExchangeRates;
    lang?: LangCode;
    services?: UtilityServiceDef[];
    now?: Date;
  }
): UtilityVoiceDraft[] {
  const rawDrafts = parseVoiceTransactions(transcript, {
    defaultCurrency: opts.defaultCurrency,
    activeYear: opts.activeYear,
    activeMonth: opts.activeMonth,
    rates: opts.rates,
    now: opts.now,
  });

  const lang = opts.lang || 'ru';

  return rawDrafts
    .filter((d) => Number(d.amount) > 0 || (d.title || '').trim().length >= 2)
    .map((d) => {
      const rawTitle = (d.title || '').trim();
      // If parseVoiceTransactions fell back to generic budget category name ("Прочие расходы") when no words were spoken
      const isGenericBudgetFallback =
        rawTitle.toLowerCase() === 'прочие расходы' || rawTitle.toLowerCase() === 'зарплата';
      const spokenTitle = isGenericBudgetFallback ? '' : rawTitle;
      const detectedSvc = detectUtilityService(spokenTitle, opts.services, lang);
      const finalTitle =
        spokenTitle ||
        detectedSvc?.label ||
        pickLang(lang, 'Utility payment', 'Коммунальный платёж', 'Комунальний платіж');
      const amt = Math.round(Math.max(0, Number(d.amount) || 0) * 100) / 100;
      return {
        title: finalTitle,
        service: detectedSvc?.label || undefined,
        amount: amt,
        currency: d.currency,
        amountUAH: amt > 0 ? toUAH(amt, d.currency, opts.rates) : 0,
        date: d.date,
      };
    });
}

// ============================================================================
// Editable Utility Services Catalog (includes Домофон by default)
// ============================================================================

export const UTILITY_SERVICE_ICONS = [
  '⚡', '🔥', '💧', '🌡️', '🌐', '🏠', '🔑', '🗑️',
  '📺', '🛡️', '🚗', '🛗', '🧹', '📡', '☎️', '💡',
];

export const UTILITY_SERVICE_COLORS = [
  '#f59e0b', '#f97316', '#0ea5e9', '#ef4444', '#6366f1',
  '#14b8a6', '#8b5cf6', '#64748b', '#10b981', '#ec4899',
];

export function getDefaultUtilityServices(lang: LangCode): UtilityServiceDef[] {
  return [
    { id: 'svc_electricity', icon: '⚡', color: '#f59e0b', label: pickLang(lang, 'Electricity', 'Свет', 'Світло') },
    { id: 'svc_gas', icon: '🔥', color: '#f97316', label: pickLang(lang, 'Gas', 'Газ', 'Газ') },
    { id: 'svc_water', icon: '💧', color: '#0ea5e9', label: pickLang(lang, 'Water', 'Вода', 'Вода') },
    { id: 'svc_heating', icon: '🌡️', color: '#ef4444', label: pickLang(lang, 'Heating', 'Отопление', 'Опалення') },
    { id: 'svc_internet', icon: '🌐', color: '#6366f1', label: pickLang(lang, 'Internet', 'Интернет', 'Інтернет') },
    { id: 'svc_rent_hoa', icon: '🏠', color: '#14b8a6', label: pickLang(lang, 'HOA / Rent', 'Квартплата', 'Квартплата') },
    { id: 'svc_intercom', icon: '🔑', color: '#8b5cf6', label: pickLang(lang, 'Intercom', 'Домофон', 'Домофон') },
    { id: 'svc_waste', icon: '🗑️', color: '#64748b', label: pickLang(lang, 'Waste', 'Вывоз мусора', 'Вивіз сміття') },
  ];
}

export function loadUtilityServices(lang: LangCode): UtilityServiceDef[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_UTILITY_SERVICES);
    if (!raw) return getDefaultUtilityServices(lang);
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return getDefaultUtilityServices(lang);
    const valid: UtilityServiceDef[] = [];
    for (let i = 0; i < parsed.length; i += 1) {
      const s = parsed[i];
      if (!s || typeof s !== 'object') continue;
      const label = typeof s.label === 'string' ? s.label.trim().slice(0, 48) : '';
      if (!label) continue;
      valid.push({
        id: typeof s.id === 'string' && s.id.trim() ? s.id.trim() : `svc_${i}_${Date.now()}`,
        label,
        icon: typeof s.icon === 'string' && s.icon.trim() ? s.icon.trim() : getUtilityIcon(label),
        color: typeof s.color === 'string' && s.color.trim() ? s.color.trim() : SUB_COLORS[i % SUB_COLORS.length],
      });
    }
    return valid.length > 0 ? valid : getDefaultUtilityServices(lang);
  } catch {
    return getDefaultUtilityServices(lang);
  }
}

export function saveUtilityServices(services: UtilityServiceDef[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_UTILITY_SERVICES, JSON.stringify(services));
  } catch {
    // ignore storage errors
  }
}

export function addUtilityService(
  services: UtilityServiceDef[],
  input: { label: string; icon?: string; color?: string }
): UtilityServiceDef[] {
  const cleanLabel = input.label.trim().slice(0, 48);
  if (!cleanLabel) return services;
  const norm = normalizeUtilityServiceKey(cleanLabel);
  if (services.some((s) => normalizeUtilityServiceKey(s.label) === norm)) {
    return services;
  }
  const next: UtilityServiceDef = {
    id: `svc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    label: cleanLabel,
    icon: (input.icon || '').trim() || getUtilityIcon(cleanLabel),
    color: (input.color || '').trim() || UTILITY_SERVICE_COLORS[services.length % UTILITY_SERVICE_COLORS.length],
  };
  return [...services, next];
}

export function updateUtilityService(
  services: UtilityServiceDef[],
  id: string,
  patch: { label?: string; icon?: string; color?: string }
): { services: UtilityServiceDef[]; oldLabel: string | null; newLabel: string | null } {
  let oldLabel: string | null = null;
  let newLabel: string | null = null;
  const updated = services.map((s) => {
    if (s.id !== id) return s;
    const nextLabel =
      typeof patch.label === 'string' && patch.label.trim()
        ? patch.label.trim().slice(0, 48)
        : s.label;
    oldLabel = s.label;
    newLabel = nextLabel;
    return {
      ...s,
      label: nextLabel,
      icon: typeof patch.icon === 'string' && patch.icon.trim() ? patch.icon.trim() : s.icon,
      color: typeof patch.color === 'string' && patch.color.trim() ? patch.color.trim() : s.color,
    };
  });
  return { services: updated, oldLabel, newLabel };
}

export function deleteUtilityService(
  services: UtilityServiceDef[],
  id: string
): UtilityServiceDef[] {
  return services.filter((s) => s.id !== id);
}

const ICON_DEFAULT_COLOR_MAP: Record<string, string> = {
  '⚡': '#f59e0b',
  '🔥': '#f97316',
  '💧': '#0ea5e9',
  '🌡️': '#ef4444',
  '🌐': '#6366f1',
  '🏠': '#14b8a6',
  '🔑': '#8b5cf6',
  '🗑️': '#64748b',
  '📺': '#06b6d4',
  '🛡️': '#10b981',
  '🚗': '#ec4899',
  '💡': '#f59e0b',
};

export function getUtilityColorForIcon(icon: string, fallbackIdx = 0): string {
  return (
    ICON_DEFAULT_COLOR_MAP[icon] ||
    UTILITY_SERVICE_COLORS[Math.abs(fallbackIdx) % UTILITY_SERVICE_COLORS.length]
  );
}

/**
 * Returns a vivid, contrast-safe version of a utility service color for amount typography
 * in Light vs Dark mode (e.g., deepens bright amber on white cards and brightens slate on dark cards).
 */
export function getReadableUtilityAmountColor(hexColor: string, darkMode: boolean): string {
  const low = String(hexColor || '').trim().toLowerCase();
  if (!darkMode) {
    if (low === '#f59e0b') return '#b45309'; // rich warm amber-gold on white
    if (low === '#f97316') return '#c2410c'; // vivid burnt orange on white
    if (low === '#0ea5e9') return '#0369a1'; // deep water blue on white
    if (low === '#ef4444') return '#dc2626'; // crisp heating red on white
    if (low === '#6366f1') return '#4338ca'; // deep internet indigo on white
    if (low === '#14b8a6') return '#0f766e'; // deep teal on white
    if (low === '#8b5cf6') return '#6d28d9'; // vivid violet on white
    if (low === '#64748b') return '#475569'; // readable slate on white
    if (low === '#10b981') return '#047857'; // crisp emerald on white
    if (low === '#ec4899') return '#be185d'; // crisp magenta on white
    return hexColor || '#0e7490';
  }
  if (low === '#f59e0b') return '#fbbf24'; // luminous electric gold on dark
  if (low === '#f97316') return '#fb923c'; // luminous flame orange on dark
  if (low === '#0ea5e9') return '#38bdf8'; // bright water sky on dark
  if (low === '#ef4444') return '#f87171'; // bright warm red on dark
  if (low === '#6366f1') return '#818cf8'; // bright indigo on dark
  if (low === '#14b8a6') return '#2dd4bf'; // bright teal on dark
  if (low === '#8b5cf6') return '#a78bfa'; // bright violet on dark
  if (low === '#64748b') return '#cbd5e1'; // readable silver-slate on dark
  if (low === '#10b981') return '#34d399'; // bright emerald on dark
  if (low === '#ec4899') return '#f472b6'; // bright pink on dark
  return hexColor || '#22d3ee';
}

export function getUtilityServiceMeta(
  title: string,
  services: UtilityServiceDef[],
  fallbackIdx = 0,
  explicitService?: string
): { key: string; label: string; icon: string; color: string } {
  const exp = String(explicitService || '').trim();
  if (exp) {
    const expKey = normalizeUtilityServiceKey(exp);
    const expFound =
      services.find((s) => normalizeUtilityServiceKey(s.label) === expKey) ||
      detectUtilityService(exp, services);
    if (expFound) {
      return {
        key: normalizeUtilityServiceKey(expFound.label),
        label: expFound.label,
        icon: expFound.icon,
        color: expFound.color,
      };
    }
    const expIcon = getUtilityIcon(exp);
    return {
      key: expKey,
      label: exp,
      icon: expIcon,
      color: getUtilityColorForIcon(expIcon, fallbackIdx),
    };
  }

  const key = normalizeUtilityServiceKey(title);
  const found =
    services.find((s) => normalizeUtilityServiceKey(s.label) === key) ||
    detectUtilityService(title, services);
  if (found) {
    return {
      key: normalizeUtilityServiceKey(found.label),
      label: found.label,
      icon: found.icon,
      color: found.color,
    };
  }
  const icon = getUtilityIcon(title);
  return {
    key,
    label: title.trim() || 'Коммуналка',
    icon,
    color: getUtilityColorForIcon(icon, fallbackIdx),
  };
}

// ============================================================================
// Hybrid Utilities Engine: Links Personal Operations (💡 Коммуналка) + Relatives
// ============================================================================

export function isUtilityCategory(category: string): boolean {
  const raw = String(category || '').trim();
  if (!raw) return false;
  if (raw === UTILITIES_CATEGORY_ID) return true;
  const low = raw.toLowerCase();
  return low.includes('коммуналк') || low.includes('комуналк') || low === 'utilities' || low.endsWith(' utilities');
}

export function combinedUtilityAmountUAH(
  entry: CombinedUtilityEntry,
  rates: ExchangeRates
): number {
  const amt = Number(entry.amount);
  if (Number.isFinite(amt) && amt > 0 && entry.currency) {
    return toUAH(amt, entry.currency, rates);
  }
  return Number(entry.amountUAH) || 0;
}

export function combinedUtilityAmountInCurrency(
  entry: CombinedUtilityEntry,
  targetCurr: CurrencyCode,
  rates: ExchangeRates
): number {
  const amt = Number(entry.amount);
  const srcCurr: CurrencyCode = entry.currency || 'UAH';
  if (Number.isFinite(amt) && amt > 0) {
    if (srcCurr === targetCurr) return amt;
    return convertCurrency(amt, srcCurr, targetCurr, rates);
  }
  return fromUAH(Number(entry.amountUAH) || 0, targetCurr, rates);
}

/**
 * Merges personal utility expenses from Operations (category = 💡 Коммуналка)
 * with relatives' utility records stored in the Utilities tab into one unified stream.
 */
export function buildCombinedUtilityEntries(
  transactions: Transaction[],
  utilities: UtilityRecord[],
  rates: ExchangeRates
): CombinedUtilityEntry[] {
  const combined: CombinedUtilityEntry[] = [];

  for (let i = 0; i < transactions.length; i += 1) {
    const tx = transactions[i];
    if (tx.type !== 'expense' || !isUtilityCategory(tx.category)) continue;
    combined.push({
      id: `mine_${tx.id}`,
      title: (tx.title || '').trim() || 'Коммуналка',
      ...(tx.utilityService ? { service: tx.utilityService } : {}),
      amount: tx.amount,
      currency: tx.currency,
      amountUAH: txAmountUAH(tx, rates),
      date: tx.date,
      source: 'mine',
      linkedTxId: tx.id,
    });
  }

  for (let i = 0; i < utilities.length; i += 1) {
    const u = utilities[i];
    combined.push({
      id: `rel_${u.id}`,
      title: (u.title || '').trim() || 'Коммуналка',
      ...(u.service ? { service: u.service } : {}),
      amount: u.amount,
      currency: u.currency,
      amountUAH: utilityAmountUAH(u, rates),
      date: u.date,
      source: 'relatives',
      utilityRecordId: u.id,
    });
  }

  return combined.sort(
    (a, b) => (b.date || '').localeCompare(a.date || '') || b.id.localeCompare(a.id)
  );
}

export function filterCombinedUtilitiesByPeriod(
  list: CombinedUtilityEntry[],
  scope: UtilityPeriodScope
): CombinedUtilityEntry[] {
  if (scope.isAllTime) return list;
  if (scope.activeRangeStart && scope.activeRangeEnd) {
    return list.filter(
      (item) => item.date >= scope.activeRangeStart! && item.date <= scope.activeRangeEnd!
    );
  }
  const ym = `${scope.activeYear}-${pad2(scope.activeMonth + 1)}`;
  return list.filter((item) => item.date && item.date.startsWith(ym));
}

export function filterCombinedUtilitiesByPayer(
  list: CombinedUtilityEntry[],
  payer: UtilityPayerFilter
): CombinedUtilityEntry[] {
  if (payer === 'all') return list;
  return list.filter((item) => item.source === payer);
}

const combinedUtilSearchCache = new WeakMap<
  CombinedUtilityEntry,
  { sig: string; haystack: string; crossScript: CrossScriptIndex }
>();

let lastUtilSearchCache: {
  list: CombinedUtilityEntry[];
  query: string;
  displayCurrency: CurrencyCode;
  rates: ExchangeRates;
  result: CombinedUtilityEntry[];
} | null = null;

export function filterCombinedUtilitiesBySearch(
  list: CombinedUtilityEntry[],
  query: string,
  displayCurrency: CurrencyCode,
  rates: ExchangeRates
): CombinedUtilityEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return list;

  if (
    lastUtilSearchCache &&
    lastUtilSearchCache.list === list &&
    lastUtilSearchCache.query === query &&
    lastUtilSearchCache.displayCurrency === displayCurrency &&
    lastUtilSearchCache.rates === rates
  ) {
    return lastUtilSearchCache.result;
  }

  const tokens = q.split(/\s+/).filter(Boolean);
  const tokenPairs = tokens.map((tok) => ({
    tok,
    variants: buildQueryTokenVariants(tok),
  }));
  const ctxSig = `${displayCurrency}|${rates.USD}|${rates.EUR}|${rates.RUB}`;

  const getCachedUtilEntry = (item: CombinedUtilityEntry) => {
    let cached = combinedUtilSearchCache.get(item);
    if (!cached || cached.sig !== ctxSig) {
      const converted = Math.round(combinedUtilityAmountInCurrency(item, displayCurrency, rates));
      const sourceLabel = item.source === 'mine' ? 'мои мой я mine' : 'родственники родители relatives';
      const rawHaystack = `${item.title} ${item.service || ''} ${item.date} ${item.amount} ${item.currency} ${converted} ${sourceLabel}`;
      cached = {
        sig: ctxSig,
        haystack: rawHaystack.toLowerCase(),
        crossScript: buildCrossScriptIndex(rawHaystack),
      };
      combinedUtilSearchCache.set(item, cached);
    }
    return cached;
  };

  let scanList = list;
  if (list.length >= 40 && tokens.length > 0) {
    const candidates = queryMiniSearchCandidates(
      list,
      ctxSig,
      (item) => getCachedUtilEntry(item).haystack,
      tokens
    );
    if (candidates && candidates.length > 0) {
      scanList = candidates;
    }
  }

  const result = scanList.filter((item) => {
    const cached = getCachedUtilEntry(item);
    return tokenPairs.every(
      ({ tok, variants }) =>
        cached.haystack.includes(tok) || tokenMatchesCrossScriptIndex(variants, cached.crossScript)
    );
  });

  lastUtilSearchCache = { list, query, displayCurrency, rates, result };
  return result;
}

export interface UtilitySplitTotals {
  totalUAH: number;
  mineUAH: number;
  relativesUAH: number;
  minePct: number;
  relativesPct: number;
  totalCount: number;
  mineCount: number;
  relativesCount: number;
}

export function buildUtilitySplitTotals(
  entries: CombinedUtilityEntry[],
  rates: ExchangeRates
): UtilitySplitTotals {
  let mineUAH = 0;
  let relativesUAH = 0;
  let mineCount = 0;
  let relativesCount = 0;

  for (let i = 0; i < entries.length; i += 1) {
    const e = entries[i];
    const uah = combinedUtilityAmountUAH(e, rates);
    if (e.source === 'mine') {
      mineUAH += uah;
      mineCount += 1;
    } else {
      relativesUAH += uah;
      relativesCount += 1;
    }
  }
  const totalUAH = mineUAH + relativesUAH;
  const minePct = totalUAH > 0 ? Math.round((mineUAH / totalUAH) * 100) : 0;
  const relativesPct = totalUAH > 0 ? Math.max(0, 100 - minePct) : 0;

  return {
    totalUAH,
    mineUAH,
    relativesUAH,
    minePct,
    relativesPct,
    totalCount: entries.length,
    mineCount,
    relativesCount,
  };
}

export interface UtilityServiceBreakdownRow {
  key: string;
  label: string;
  icon: string;
  color: string;
  totalUAH: number;
  mineUAH: number;
  relativesUAH: number;
  pct: number;
  count: number;
}

export function buildUtilityServiceBreakdown(
  entries: CombinedUtilityEntry[],
  services: UtilityServiceDef[],
  rates: ExchangeRates
): UtilityServiceBreakdownRow[] {
  const map = new Map<string, UtilityServiceBreakdownRow>();
  let grandTotal = 0;
  let colorIdx = 0;

  for (let i = 0; i < entries.length; i += 1) {
    const e = entries[i];
    const uah = combinedUtilityAmountUAH(e, rates);
    grandTotal += uah;
    const meta = getUtilityServiceMeta(e.title, services, colorIdx, e.service);
    const key = meta.key;
    const existing = map.get(key);
    if (existing) {
      existing.totalUAH += uah;
      if (e.source === 'mine') existing.mineUAH += uah;
      else existing.relativesUAH += uah;
      existing.count += 1;
    } else {
      colorIdx += 1;
      map.set(key, {
        key,
        label: meta.label,
        icon: meta.icon,
        color: meta.color,
        totalUAH: uah,
        mineUAH: e.source === 'mine' ? uah : 0,
        relativesUAH: e.source === 'relatives' ? uah : 0,
        pct: 0,
        count: 1,
      });
    }
  }

  const rows = [...map.values()].sort((a, b) => b.totalUAH - a.totalUAH);
  for (let i = 0; i < rows.length; i += 1) {
    rows[i].pct = grandTotal > 0 ? (rows[i].totalUAH / grandTotal) * 100 : 0;
  }
  return rows;
}

/**
 * Converts relatives' UtilityRecords into synthetic expense Transactions under 💡 Коммуналка
 * strictly for read-only Analytics full-picture aggregation (NEVER persisted to transactions).
 */
export function toSyntheticUtilityTransactions(
  utilities: UtilityRecord[],
  rates: ExchangeRates
): Transaction[] {
  return utilities.map((u) => ({
    id: `rel_util_${u.id}`,
    title: u.title,
    ...(u.service ? { utilityService: u.service } : {}),
    amount: u.amount,
    currency: u.currency,
    amountUAH: utilityAmountUAH(u, rates),
    type: 'expense',
    category: UTILITIES_CATEGORY_ID,
    date: u.date,
  }));
}

/**
 * Groups combined utility entries by day / week / month / year using the exact same
 * bucket math as AnalyticsTab Period Mode.
 */
export function groupCombinedUtilitiesByPeriod(
  entries: CombinedUtilityEntry[],
  grouping: PeriodGrouping,
  lang: LangCode,
  rates: ExchangeRates
): PeriodBucket[] {
  const asTx: Transaction[] = entries.map((e) => ({
    id: e.id,
    title: e.title,
    amount: e.amount,
    currency: e.currency,
    amountUAH: combinedUtilityAmountUAH(e, rates),
    type: 'expense',
    category: UTILITIES_CATEGORY_ID,
    date: e.date,
  }));
  return groupTransactionsByPeriod(asTx, grouping, lang, rates);
}

