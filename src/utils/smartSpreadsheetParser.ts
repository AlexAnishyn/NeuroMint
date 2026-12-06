import * as XLSX from 'xlsx';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../data/constants';
import type { CurrencyCode, ExchangeRates, Transaction, TxType } from '../types';
import { toUAH } from './currency';
import { analyzeCommentForTransaction, resolveMonthIndex } from './voiceParser';

export interface SmartImportOptions {
  defaultCurrency: CurrencyCode;
  rates: ExchangeRates;
  now?: Date;
}

export interface SmartImportResult {
  transactions: Transaction[];
  sheetsProcessed: string[];
  detectedLayout: 'transactional' | 'split_columns' | 'matrix_rows_dates' | 'matrix_cols_dates' | 'mixed' | 'none';
  skippedRows: number;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatIso(year: number, month0: number, day: number): string {
  const dim = new Date(year, month0 + 1, 0).getDate();
  const d = Math.max(1, Math.min(dim, Math.round(day)));
  const m = Math.max(0, Math.min(11, Math.round(month0)));
  return `${year}-${pad2(m + 1)}-${pad2(d)}`;
}

function todayIso(now: Date): string {
  return formatIso(now.getFullYear(), now.getMonth(), now.getDate());
}

export interface SmartDateOptions {
  preferMdySlash?: boolean;
  /** If set, yearless dates that land strictly after this ISO date roll back 1 year */
  maxIsoNoYear?: string | null;
}

function applyYearlessFutureGuard(iso: string, maxIsoNoYear?: string | null): string {
  if (!maxIsoNoYear || iso <= maxIsoNoYear) return iso;
  const y = parseInt(iso.slice(0, 4), 10);
  const m0 = parseInt(iso.slice(5, 7), 10) - 1;
  const d = parseInt(iso.slice(8, 10), 10);
  return formatIso(y - 1, m0, d);
}

/**
 * Infers a year and/or month from a sheet/file title such as "Ноябрь 2026", "2026-11", "Октябрь", "11.2025".
 */
export function inferPeriodFromSheetName(
  sheetName: string,
  fallbackNow: Date
): { year: number; month: number | null; explicitYear: boolean } {
  const s = String(sheetName || '').trim();
  const yearMatch = s.match(/\b(20\d{2})\b/);
  const explicitYear = Boolean(yearMatch);
  const year = yearMatch ? parseInt(yearMatch[1], 10) : fallbackNow.getFullYear();

  // YYYY-MM or MM.YYYY
  const ymMatch = s.match(/\b(20\d{2})[-./](\d{1,2})\b/);
  if (ymMatch) {
    const m = parseInt(ymMatch[2], 10);
    if (m >= 1 && m <= 12) return { year: parseInt(ymMatch[1], 10), month: m - 1, explicitYear: true };
  }
  const myMatch = s.match(/\b(\d{1,2})[-./](20\d{2})\b/);
  if (myMatch) {
    const m = parseInt(myMatch[1], 10);
    if (m >= 1 && m <= 12) return { year: parseInt(myMatch[2], 10), month: m - 1, explicitYear: true };
  }

  const tokens = s.toLowerCase().split(/[\s\-_.,/()]+/).filter(Boolean);
  for (const tok of tokens) {
    const idx = resolveMonthIndex(tok);
    if (idx >= 0) return { year, month: idx, explicitYear };
  }

  return { year, month: null, explicitYear };
}

/**
 * Checks whether an Excel number format string represents a date/datetime format.
 */
function isExcelDateFormat(fmt: unknown): boolean {
  if (typeof fmt !== 'string') return false;
  const raw = fmt.trim();
  if (!raw || raw === 'General' || raw === '@' || /^[#0.,\s%$₴€₽\-+()]+$/.test(raw)) return false;
  // Strip quoted literals and [locale/color] brackets
  const cleaned = raw.replace(/"[^"]*"/g, '').replace(/\[[^\]]*\]/g, '').toLowerCase();
  // Must contain at least two of d/m/y tokens (or yyyy) and not just time h:m:s
  const hasY = /y{2,4}/.test(cleaned);
  const hasD = /d{1,4}/.test(cleaned);
  const hasM = /m{1,5}/.test(cleaned);
  if ((hasY && hasM) || (hasD && hasM) || (hasY && hasD)) return true;
  try {
    return Boolean(XLSX.SSF && typeof XLSX.SSF.is_date === 'function' && XLSX.SSF.is_date(raw));
  } catch {
    return false;
  }
}

/**
 * Parses an Excel cell value into an ISO date string (YYYY-MM-DD) if it represents a date.
 */
export function parseSmartDate(
  val: unknown,
  hintYear: number,
  hintMonth: number | null,
  allowBareDay = false,
  allowSerialNumber = true,
  dateOpts?: SmartDateOptions
): string | null {
  if (val === null || val === undefined || val === '') return null;

  if (val instanceof Date && !isNaN(val.getTime())) {
    const y = val.getFullYear();
    if (y >= 2000 && y <= 2100) {
      return formatIso(y, val.getMonth(), val.getDate());
    }
  }

  if (typeof val === 'number' && Number.isFinite(val)) {
    // Excel serial date range (2000-01-01 is 36526, 2060-01-01 is 58440) — only when allowed
    // so large salary amounts like 45000 UAH are never mistaken for serial dates!
    if (allowSerialNumber && val >= 36526 && val <= 60000) {
      const epochMs = Date.UTC(1899, 11, 30) + Math.floor(val) * 86400000;
      const dt = new Date(epochMs);
      const y = dt.getUTCFullYear();
      if (y >= 2000 && y <= 2099) {
        return formatIso(y, dt.getUTCMonth(), dt.getUTCDate());
      }
    }
    if (allowBareDay && Number.isInteger(val) && val >= 1 && val <= 31 && hintMonth !== null) {
      const iso = formatIso(hintYear, hintMonth, val);
      return applyYearlessFutureGuard(iso, dateOpts?.maxIsoNoYear);
    }
    return null;
  }

  const str = String(val).trim();
  if (!str) return null;

  // Bare integer day (e.g. "1", "15") only when context specifies month
  if (allowBareDay && /^\d{1,2}$/.test(str) && hintMonth !== null) {
    const d = parseInt(str, 10);
    if (d >= 1 && d <= 31) {
      const iso = formatIso(hintYear, hintMonth, d);
      return applyYearlessFutureGuard(iso, dateOpts?.maxIsoNoYear);
    }
  }

  // ISO YYYY-MM-DD (optionally with timestamp)
  const isoMatch = str.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T\s].*)?$/);
  if (isoMatch) {
    const y = parseInt(isoMatch[1], 10);
    const m = parseInt(isoMatch[2], 10);
    const d = parseInt(isoMatch[3], 10);
    if (y >= 2000 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return formatIso(y, m - 1, d);
    }
  }

  // DD.MM.YYYY or DD/MM/YYYY or DD-MM-YYYY (with 2- or 4-digit year)
  const dmyMatch = str.match(/^(\d{1,2})([./\-])(\d{1,2})\2(\d{2,4})(?:\s+\d{1,2}:\d{2}(?::\d{2})?)?$/);
  if (dmyMatch) {
    let p1 = parseInt(dmyMatch[1], 10);
    const sep = dmyMatch[2];
    let p2 = parseInt(dmyMatch[3], 10);
    let y = parseInt(dmyMatch[4], 10);
    if (y < 100) y += 2000;
    if (y >= 2000 && y <= 2100) {
      // Handle MM/DD/YYYY when second part > 12 OR sheet-wide slash dates use MDY order
      const useMdy = (p2 > 12 && p1 <= 12) || (sep === '/' && dateOpts?.preferMdySlash && p1 <= 12 && p2 <= 31);
      if (useMdy) {
        const tmp = p1;
        p1 = p2;
        p2 = tmp;
      }
      if (p2 >= 1 && p2 <= 12 && p1 >= 1 && p1 <= 31) {
        return formatIso(y, p2 - 1, p1);
      }
    }
  }

  // DD.MM or DD/MM without year (require 2-digit month for dot format to reduce collision with decimal prices)
  const dmMatch = str.match(/^(\d{1,2})([./])(\d{1,2})$/);
  if (dmMatch) {
    const sep = dmMatch[2];
    const p1Str = dmMatch[1];
    const p2Str = dmMatch[3];
    // For dot-separated strings without year, require two-digit month (e.g. "05.11" or "5.09") or day<=31 & month 01..12
    // Reject obvious 1-digit decimals like "5.5"
    if (sep === '.' && p2Str.length < 2) {
      return null;
    }
    let d = parseInt(p1Str, 10);
    let m = parseInt(p2Str, 10);
    if (sep === '/' && ((m > 12 && d <= 12) || (dateOpts?.preferMdySlash && d <= 12 && m <= 31))) {
      const tmp = d;
      d = m;
      m = tmp;
    }
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      const iso = formatIso(hintYear, m - 1, d);
      return applyYearlessFutureGuard(iso, dateOpts?.maxIsoNoYear);
    }
  }

  // Text date like "5 декабря 2026", "15 нояб", "Dec 5, 2026", "15 Dec 2026"
  const textDmMatch = str.match(/^(\d{1,2})\s+([а-яёіїєґa-z]+)\.?(?:[\s,]+(\d{2,4}))?(?:\s*г\.?)?$/i);
  if (textDmMatch) {
    const d = parseInt(textDmMatch[1], 10);
    const mIdx = resolveMonthIndex(textDmMatch[2]);
    if (mIdx >= 0 && d >= 1 && d <= 31) {
      let y = hintYear;
      if (textDmMatch[3]) {
        const yNum = parseInt(textDmMatch[3], 10);
        y = yNum < 100 ? 2000 + yNum : yNum;
        return formatIso(y, mIdx, d);
      }
      return applyYearlessFutureGuard(formatIso(y, mIdx, d), dateOpts?.maxIsoNoYear);
    }
  }

  const textMdMatch = str.match(/^([а-яёіїєґa-z]+)\.?\s+(\d{1,2})(?:[\s,]+(\d{2,4}))?$/i);
  if (textMdMatch) {
    const mIdx = resolveMonthIndex(textMdMatch[1]);
    const d = parseInt(textMdMatch[2], 10);
    if (mIdx >= 0 && d >= 1 && d <= 31) {
      let y = hintYear;
      if (textMdMatch[3]) {
        const yNum = parseInt(textMdMatch[3], 10);
        y = yNum < 100 ? 2000 + yNum : yNum;
        return formatIso(y, mIdx, d);
      }
      return applyYearlessFutureGuard(formatIso(y, mIdx, d), dateOpts?.maxIsoNoYear);
    }
  }

  return null;
}

/**
 * Extracts a date even when embedded inside a short group banner string like "Расходы 05.11.2026" or "За 12 ноября".
 * Uses strict token boundaries so decimal numbers like "Курс 41.12" or "Бензин 125.12" NEVER match as dates.
 */
function extractEmbeddedBannerDate(
  val: unknown,
  hintYear: number,
  hintMonth: number | null,
  dateOpts?: SmartDateOptions
): string | null {
  const direct = parseSmartDate(val, hintYear, hintMonth, false, false, dateOpts);
  if (direct) return direct;
  if (typeof val !== 'string') return null;
  const s = val.trim();
  if (!s || s.length > 64) return null;
  // Require strict boundaries around date tokens so substrings of prices ("41.12", "125.12") are never captured
  const mFull = s.match(/(?:^|[\s(,:;–—-])(\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[./\-]\d{1,2}[./\-]\d{2,4})(?=$|[\s),:;–—-])/);
  if (mFull) {
    const iso = parseSmartDate(mFull[1], hintYear, hintMonth, false, false, dateOpts);
    if (iso) return iso;
  }
  // Only allow embedded DD.MM without year when no currency symbol is present and bounded cleanly
  if (!detectCurrencyFromText(s)) {
    const mShort = s.match(/(?:^|[\s(,:;–—-])(\d{1,2}[./]\d{2})(?=$|[\s),:;–—-])/);
    if (mShort) {
      const iso = parseSmartDate(mShort[1], hintYear, hintMonth, false, false, dateOpts);
      if (iso) return iso;
    }
  }
  const mText = s.match(/(?:^|[\s(,:;–—-])(\d{1,2}\s+[а-яёіїєґa-z]+\.?(?:[\s,]+\d{2,4})?)(?=$|[\s),:;–—-])/i);
  if (mText) {
    const iso = parseSmartDate(mText[1], hintYear, hintMonth, false, false, dateOpts);
    if (iso) return iso;
  }
  return null;
}

export function detectCurrencyFromText(text: string): CurrencyCode | null {
  const s = String(text || '').trim();
  if (!s) return null;
  if (/₴|(?:^|[^а-яёіїєґa-z])(?:uah|грн\.?|грив[а-яёіїєґ]*)(?=$|[^а-яёіїєґa-z])/i.test(s)) return 'UAH';
  if (/\$|(?:^|[^а-яёіїєґa-z])(?:usd|долл?\.?|долар[а-яёіїєґ]*|dollars?)(?=$|[^а-яёіїєґa-z])/i.test(s)) return 'USD';
  if (/€|(?:^|[^а-яёіїєґa-z])(?:eur|евро|євро|euros?)(?=$|[^а-яёіїєґa-z])/i.test(s)) return 'EUR';
  if (/₽|(?:^|[^а-яёіїєґa-z])(?:rub|rur|руб\.?|рубл[а-яё]*)(?=$|[^а-яёіїєґa-z])/i.test(s)) return 'RUB';
  return null;
}

/**
 * Parses numeric amount cells including currency signs, thousand spaces/commas, accounting parentheses, etc.
 */
export function parseSmartAmount(
  val: unknown,
  fallbackCurrency: CurrencyCode,
  allowShortDotDecimal = false
): { amount: number; currency: CurrencyCode; explicitSign: '+' | '-' | null } | null {
  if (val === null || val === undefined || val === '') return null;

  if (typeof val === 'number') {
    if (!Number.isFinite(val) || val === 0) return null;
    return {
      amount: Math.round(val * 100) / 100,
      currency: fallbackCurrency,
      explicitSign: val < 0 ? '-' : null,
    };
  }

  let s = String(val).trim();
  if (!s || /^[-–—]+$/.test(s)) return null;
  // Always reject full 3-part dates (DD.MM.YYYY, YYYY-MM-DD) and slash dates (DD/MM)
  if (
    /^\d{1,2}[./\-]\d{1,2}[./\-]\d{2,4}$/.test(s) ||
    /^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}/.test(s) ||
    /^\d{1,2}[/\-]\d{1,2}$/.test(s)
  ) {
    return null;
  }
  // Reject bare DD.MM only when not explicitly inside a known amount column
  if (!allowShortDotDecimal && /^\d{1,2}\.\d{2}$/.test(s)) {
    const p1 = parseInt(s.split('.')[0], 10);
    const p2 = parseInt(s.split('.')[1], 10);
    if (p1 >= 1 && p1 <= 31 && p2 >= 1 && p2 <= 12) {
      return null;
    }
  }

  const detectedCurr = detectCurrencyFromText(s) || fallbackCurrency;
  let isNeg = false;
  let explicitSign: '+' | '-' | null = null;

  if (/^\(.*\)$/.test(s)) {
    isNeg = true;
    explicitSign = '-';
    s = s.slice(1, -1).trim();
  }
  if (/^[−–-]/.test(s)) {
    isNeg = true;
    explicitSign = '-';
    s = s.slice(1).trim();
  } else if (/^\+/.test(s)) {
    explicitSign = '+';
    s = s.slice(1).trim();
  }

  // Strip currency symbols/codes and spaces/NBSP (Cyrillic-safe boundaries)
  const cleaned = s
    .replace(/[₴$€₽]/g, '')
    .replace(/(?:^|[^а-яёіїєґa-z])(?:uah|usd|eur|rub|rur|грн\.?|грив[а-яёіїєґ]*|руб\.?|рубл[а-яё]*|долл?\.?|долар[а-яёіїєґ]*|евро|євро|dollars?|euros?)(?=$|[^а-яёіїєґa-z])/gi, ' ')
    .replace(/[\s\u00A0\u202F\u2009']/g, '')
    .trim();

  if (!cleaned || !/^\d[\d.,]*$/.test(cleaned)) return null;

  // Determine decimal separator vs thousand separators
  let numStr = cleaned;
  const lastComma = numStr.lastIndexOf(',');
  const lastDot = numStr.lastIndexOf('.');
  if (lastComma > -1 && lastDot > -1) {
    if (lastComma > lastDot) {
      // 1.250,50 -> 1250.50
      numStr = numStr.replace(/\./g, '').replace(',', '.');
    } else {
      // 1,250.50 -> 1250.50
      numStr = numStr.replace(/,/g, '');
    }
  } else if (lastComma > -1) {
    const after = numStr.slice(lastComma + 1);
    if (after.length === 3 && numStr.indexOf(',') === lastComma && numStr.length > 4) {
      // e.g. 1,500 -> 1500
      numStr = numStr.replace(/,/g, '');
    } else if (numStr.split(',').length > 2) {
      numStr = numStr.replace(/,/g, '');
    } else {
      numStr = numStr.replace(',', '.');
    }
  } else if (lastDot > -1) {
    if (numStr.split('.').length > 2) {
      numStr = numStr.replace(/\./g, '');
    }
  }

  const parsed = parseFloat(numStr);
  if (!Number.isFinite(parsed) || parsed === 0) return null;
  const signed = isNeg ? -Math.abs(parsed) : parsed;
  return {
    amount: Math.round(signed * 100) / 100,
    currency: detectedCurr,
    explicitSign,
  };
}

function isSummaryRow(row: unknown[]): boolean {
  const joined = row
    .slice(0, 4)
    .map((c) => String(c ?? '').trim().toLowerCase())
    .filter(Boolean)
    .join(' ');
  if (!joined) return false;
  return /^(?:итого|всего|разом|всього|сумм?а|баланс|остаток|залишок|total|subtotal|grand\s+total|summary|balance|net)(?=$|[^а-яёіїєґa-z])/i.test(
    joined
  );
}

function isHeaderKeywordRow(row: unknown[]): boolean {
  let hits = 0;
  for (const cell of row) {
    const s = String(cell ?? '').trim().toLowerCase();
    if (!s) continue;
    if (
      /^(?:дата|date|день|day|число|время|период|сумм?а|amount|total|цена|стоимость|доход[ы]?|дохід|приход|надходження|income|credit|расход[ы]?|витрат[аи]?|уход|expense|debit|категор|category|тип|вид|type|описание|комментар|назначен|статья|название|детали|note|description|comment|title|merchant|валют|currency|сч[её]т|account)/.test(
        s
      )
    ) {
      hits += 1;
    }
  }
  return hits >= 2;
}

function inferTypeFromText(text: string): TxType | null {
  const s = String(text || '').trim().toLowerCase();
  if (!s) return null;
  if (
    /(доход|дохід|приход|надходж|поступл|зачисл|income|credit|inflow|salary|зарплат|офиц[иа]алк|офіціалк|аванс|прибыл|выплат|виплат|\+$)/i.test(
      s
    )
  ) {
    return 'income';
  }
  if (
    !/(снял|сняти|комисси|комісі|купил|покуп|оплат|трат|расход|витрат)/i.test(s) &&
    /(?:^|[^а-яёіїєґa-z])(?:нал(?:\.|ичк[ауие]?|ичными|ом)?|готівк[ауи]?|на\s+карту|на\s+картку)(?=$|[^а-яёіїєґa-z])/i.test(s)
  ) {
    return 'income';
  }
  if (/(расход|витрат|списан|уход|трат|оплат|покуп|expense|debit|outflow|spent|-$)/i.test(s)) {
    return 'expense';
  }
  return null;
}

function isPureSectionBanner(text: string): TxType | null {
  const s = String(text || '').trim().toLowerCase();
  if (!s || s.length > 42) return null;
  if (/^(?:доход[ыі]?|дохід|поступлени[яе]|приход[ы]?|надходження|incomes?|earnings?)(?:\s|$|:|-)/i.test(s)) {
    return 'income';
  }
  if (/^(?:расход[ы]?|витрат[иа]?|трат[ы]?|expenses?|spending)(?:\s|$|:|-)/i.test(s)) {
    return 'expense';
  }
  return null;
}

function resolveCategoryAndTypeForImport(
  rawCategory: string,
  rawTitle: string,
  explicitType: TxType | null
): { type: TxType; category: string } {
  const combined = `${rawCategory} ${rawTitle}`.trim();
  const analysis = analyzeCommentForTransaction(combined, explicitType || 'expense');

  const finalType: TxType = explicitType || (analysis.matched ? analysis.type : 'expense');
  const validList = finalType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  if (analysis.matched && validList.some((c) => c.id === analysis.category)) {
    return { type: finalType, category: analysis.category };
  }

  // Try matching rawCategory directly if combined leaned the other way
  if (rawCategory) {
    const catOnly = analyzeCommentForTransaction(rawCategory, finalType);
    if (catOnly.matched && validList.some((c) => c.id === catOnly.category)) {
      return { type: finalType, category: catOnly.category };
    }
  }

  return {
    type: finalType,
    category: finalType === 'income' ? INCOME_CATEGORIES[0].id : EXPENSE_CATEGORIES[7].id,
  };
}

interface ColumnMap {
  dateCol: number;
  amountCol: number;
  incomeCol: number;
  expenseCol: number;
  typeCol: number;
  categoryCol: number;
  titleCol: number;
  currencyCol: number;
}

function mapColumnsFromHeader(headerRow: unknown[]): ColumnMap {
  const map: ColumnMap = {
    dateCol: -1,
    amountCol: -1,
    incomeCol: -1,
    expenseCol: -1,
    typeCol: -1,
    categoryCol: -1,
    titleCol: -1,
    currencyCol: -1,
  };

  headerRow.forEach((raw, idx) => {
    const h = String(raw ?? '').trim().toLowerCase();
    if (!h) return;

    if (map.dateCol < 0 && /(?:дата|date|число|день|day|время|time|when)/i.test(h)) {
      map.dateCol = idx;
      return;
    }
    if (map.currencyCol < 0 && /(?:валют|curr|ccy)/i.test(h)) {
      map.currencyCol = idx;
      return;
    }
    if (map.incomeCol < 0 && /(?:доход|дохід|приход|надходж|поступл|income|credit|inflow|plus)/i.test(h)) {
      map.incomeCol = idx;
      return;
    }
    if (map.expenseCol < 0 && /(?:расход|витрат|уход|списан|трат|expense|debit|outflow|minus)/i.test(h)) {
      map.expenseCol = idx;
      return;
    }
    if (map.amountCol < 0 && /(?:сумм?а|amount|value|price|цена|стоимость|итого|всего|sum)/i.test(h)) {
      map.amountCol = idx;
      return;
    }
    if (map.typeCol < 0 && /^(?:тип|вид|операц|направлен|type|kind|direction)/i.test(h)) {
      map.typeCol = idx;
      return;
    }
    if (map.categoryCol < 0 && /(?:категор|групп|раздел|статья|category|group|tag)/i.test(h)) {
      map.categoryCol = idx;
      return;
    }
    if (
      map.titleCol < 0 &&
      /(?:описан|коммент|назначен|назван|наименован|детал|примечан|место|контрагент|title|desc|note|comment|memo|item|merchant|name)/i.test(h)
    ) {
      map.titleCol = idx;
    }
  });

  return map;
}

/**
 * Detects whether a sheet is a Matrix / Calendar pivot table:
 * Case A: Column 0 is dates (or day numbers) and Header Row columns 1..N are categories/items (e.g. Продукты, Кафе, Такси, Зарплата).
 * Case B: Row 0 columns 1..N are dates (e.g. 01.11, 02.11, 03.11) and Column 0 rows 1..M are categories/items.
 */
function tryParseMatrixSheet(
  rows: unknown[][],
  sheetName: string,
  hintYear: number,
  hintMonth: number | null,
  dateOpts: SmartDateOptions,
  options: SmartImportOptions,
  idPrefix: string
): { transactions: Transaction[]; layout: 'matrix_rows_dates' | 'matrix_cols_dates' } | null {
  if (rows.length < 2) return null;

  // Find first non-empty row as candidate header
  let headerIdx = -1;
  for (let i = 0; i < Math.min(6, rows.length); i++) {
    const nonEmpty = rows[i].filter((c) => c !== null && c !== undefined && String(c).trim() !== '').length;
    if (nonEmpty >= 3) {
      headerIdx = i;
      break;
    }
  }
  if (headerIdx < 0) return null;

  const header = rows[headerIdx];
  const dataRows = rows.slice(headerIdx + 1);

  // Case B: Header columns 1..N are dates (at least 3 date headers)
  const colDates: Array<{ col: number; iso: string }> = [];
  for (let c = 1; c < header.length; c++) {
    const iso = parseSmartDate(header[c], hintYear, hintMonth, hintMonth !== null, true, dateOpts);
    if (iso) colDates.push({ col: c, iso });
  }
  if (colDates.length >= 3) {
    const txs: Transaction[] = [];
    let currentSectionType: TxType | null = null;

    dataRows.forEach((row, rIdx) => {
      if (!row || row.length === 0) return;
      if (isSummaryRow(row)) return;
      const rowLabel = String(row[0] ?? '').trim();
      if (!rowLabel) return;

      // Check if this row is a section header ("Доходы", "Расходы") with no numbers
      const hasAnyNumber = colDates.some(({ col }) => parseSmartAmount(row[col], options.defaultCurrency, true) !== null);
      if (!hasAnyNumber) {
        const secType = inferTypeFromText(rowLabel);
        if (secType) currentSectionType = secType;
        return;
      }

      const resolved = resolveCategoryAndTypeForImport(rowLabel, rowLabel, currentSectionType);
      colDates.forEach(({ col, iso }) => {
        const amt = parseSmartAmount(row[col], options.defaultCurrency, true);
        if (!amt) return;
        const absAmt = Math.abs(amt.amount);
        const type: TxType =
          amt.explicitSign === '-'
            ? 'expense'
            : amt.explicitSign === '+'
              ? 'income'
              : resolved.type;
        const finalRes =
          type !== resolved.type
            ? resolveCategoryAndTypeForImport(rowLabel, rowLabel, type)
            : resolved;
        txs.push({
          id: `${idPrefix}_mc_${rIdx}_${col}`,
          title: rowLabel,
          amount: absAmt,
          currency: amt.currency,
          amountUAH: toUAH(absAmt, amt.currency, options.rates),
          type: finalRes.type,
          category: finalRes.category,
          date: iso,
        });
      });
    });

    if (txs.length > 0) return { transactions: txs, layout: 'matrix_cols_dates' };
  }

  // Case A: Column 0 rows are dates, Header columns 1..N are category/item names (NOT standard transaction headers like Сумма/Категория/Описание)
  const colMap = mapColumnsFromHeader(header);
  const looksLikeStandardTable =
    colMap.amountCol >= 0 || (colMap.incomeCol >= 0 && colMap.expenseCol >= 0 && header.filter((c) => String(c ?? '').trim()).length <= 6);

  if (!looksLikeStandardTable) {
    const candidateCols: Array<{ col: number; label: string }> = [];
    for (let c = 1; c < header.length; c++) {
      const label = String(header[c] ?? '').trim();
      if (!label) continue;
      if (/^(?:итого|всего|разом|баланс|остаток|total|balance|comment|комментарий|примечание)/i.test(label)) {
        continue;
      }
      candidateCols.push({ col: c, label });
    }

    if (candidateCols.length >= 2) {
      let validDateRows = 0;
      const txs: Transaction[] = [];
      const col0Header = String(header[0] ?? '').trim();
      const col0IsDateHeader = /(?:дата|date|день|day|число)/i.test(col0Header) && !/^(?:№|#|id|п\/п)$/i.test(col0Header);
      const allowBareDay = col0IsDateHeader && hintMonth !== null;

      dataRows.forEach((row, rIdx) => {
        if (!row || row.length === 0 || isSummaryRow(row)) return;
        const iso = parseSmartDate(row[0], hintYear, hintMonth, allowBareDay, true, dateOpts);
        if (!iso) return;
        validDateRows += 1;

        candidateCols.forEach(({ col, label }) => {
          const amt = parseSmartAmount(row[col], options.defaultCurrency, true);
          if (!amt) return;
          const absAmt = Math.abs(amt.amount);
          const explicitType =
            amt.explicitSign === '-'
              ? 'expense'
              : amt.explicitSign === '+'
                ? 'income'
                : inferTypeFromText(label);
          const resolved = resolveCategoryAndTypeForImport(label, label, explicitType);
          txs.push({
            id: `${idPrefix}_mr_${rIdx}_${col}`,
            title: label,
            amount: absAmt,
            currency: amt.currency,
            amountUAH: toUAH(absAmt, amt.currency, options.rates),
            type: resolved.type,
            category: resolved.category,
            date: iso,
          });
        });
      });

      if (validDateRows >= 1 && txs.length > 0) {
        return { transactions: txs, layout: 'matrix_rows_dates' };
      }
    }
  }

  void sheetName;
  return null;
}

/**
 * Detects side-by-side table blocks separated either by completely empty divider columns
 * (e.g. Expenses in cols A-C, blank col D, Incomes in cols E-G) OR by repeated "Дата / Date" header starts
 * (e.g. [Дата, Статья, Сумма, Дата, Статья, Сумма]).
 */
function splitSideBySideBands(rows: unknown[][], defaultCurrency: CurrencyCode): Array<{ startCol: number; endCol: number }> | null {
  const maxCols = rows.reduce((m, r) => Math.max(m, r.length), 0);
  if (maxCols < 5) return null;

  // 1) Check repeated "Дата / Date" header starts in the first 6 rows (handles side-by-side tables with no blank divider)
  for (let i = 0; i < Math.min(6, rows.length); i++) {
    const row = rows[i];
    const dateHeaderCols: number[] = [];
    for (let c = 0; c < row.length; c++) {
      const h = String(row[c] ?? '').trim().toLowerCase();
      if (/^(?:дата|date|день|day|число)$/.test(h)) {
        dateHeaderCols.push(c);
      }
    }
    if (dateHeaderCols.length >= 2) {
      const bands: Array<{ startCol: number; endCol: number }> = [];
      for (let k = 0; k < dateHeaderCols.length; k++) {
        const startCol = dateHeaderCols[k];
        const endCol = k + 1 < dateHeaderCols.length ? dateHeaderCols[k + 1] - 1 : maxCols - 1;
        if (endCol - startCol + 1 >= 2) {
          bands.push({ startCol, endCol });
        }
      }
      if (bands.length >= 2) return bands;
    }
  }

  // 2) Check blank divider columns
  const colFilledCount = new Array<number>(maxCols).fill(0);
  const colHasAmt = new Array<boolean>(maxCols).fill(false);

  for (const row of rows) {
    for (let c = 0; c < maxCols; c++) {
      const cell = row[c];
      if (cell !== null && cell !== undefined && String(cell).trim() !== '') {
        colFilledCount[c] += 1;
        if (parseSmartAmount(cell, defaultCurrency)) colHasAmt[c] = true;
      }
    }
  }

  const bands: Array<{ startCol: number; endCol: number }> = [];
  let start = -1;
  for (let c = 0; c < maxCols; c++) {
    const empty = colFilledCount[c] === 0;
    if (!empty && start < 0) {
      start = c;
    } else if (empty && start >= 0) {
      bands.push({ startCol: start, endCol: c - 1 });
      start = -1;
    }
  }
  if (start >= 0) {
    bands.push({ startCol: start, endCol: maxCols - 1 });
  }

  if (bands.length < 2) return null;
  const validBands = bands.filter((b) => {
    if (b.endCol - b.startCol + 1 < 2) return false;
    for (let c = b.startCol; c <= b.endCol; c++) {
      if (colHasAmt[c]) return true;
    }
    return false;
  });

  return validBands.length >= 2 ? validBands : null;
}

/**
 * Inspects slash-formatted dates across a sheet to determine whether the sheet uses US MM/DD order.
 */
function detectPreferMdySlash(rows: unknown[][]): boolean {
  let mdyHits = 0;
  let dmyHits = 0;
  for (const row of rows) {
    for (const cell of row) {
      if (typeof cell !== 'string') continue;
      const m = cell.trim().match(/^(\d{1,2})\/(\d{1,2})(?:\/\d{2,4})?$/);
      if (!m) continue;
      const p1 = parseInt(m[1], 10);
      const p2 = parseInt(m[2], 10);
      if (p1 <= 12 && p2 > 12 && p2 <= 31) mdyHits += 1;
      else if (p1 > 12 && p1 <= 31 && p2 <= 12) dmyHits += 1;
    }
  }
  return mdyHits > 0 && mdyHits > dmyHits;
}

/**
 * Scans the sheet name, filename, top banner rows, and explicit full dates to establish accurate year/month context.
 */
function inferSheetDateContext(
  rows: unknown[][],
  sheetName: string,
  fileName: string,
  now: Date
): {
  hintYear: number;
  hintMonth: number | null;
  explicitYear: boolean;
  dateOpts: SmartDateOptions;
  defaultFallbackDate: string;
} {
  const preferMdySlash = detectPreferMdySlash(rows);
  const today = todayIso(now);

  // 1) Sheet name -> 2) File name -> 3) First 5 rows title banners
  let fromSheet = inferPeriodFromSheetName(sheetName, now);
  const fromFile = inferPeriodFromSheetName(fileName.replace(/\.[^.]+$/, ''), now);

  let hintYear = fromSheet.explicitYear ? fromSheet.year : fromFile.explicitYear ? fromFile.year : now.getFullYear();
  let explicitYear = fromSheet.explicitYear || fromFile.explicitYear;
  let hintMonth: number | null = fromSheet.month !== null ? fromSheet.month : fromFile.month;

  // Scan top 5 rows for explicit month/year title banners (e.g. "Ноябрь 2026" in row 0 when sheet is named "Лист1")
  if (hintMonth === null || !explicitYear) {
    for (let r = 0; r < Math.min(5, rows.length); r++) {
      const row = rows[r];
      const nonEmpty = row.filter((c) => c !== null && c !== undefined && String(c).trim() !== '');
      if (nonEmpty.length === 0 || nonEmpty.length > 3) continue;
      for (const cell of nonEmpty) {
        const s = String(cell ?? '').trim();
        if (s.length < 3 || s.length > 48) continue;
        // Skip full day dates (those are per-row dates, not month headers)
        if (/^\d{4}-\d{2}-\d{2}$/.test(s) || /^\d{1,2}[./\-]\d{1,2}[./\-]\d{2,4}$/.test(s)) continue;
        const p = inferPeriodFromSheetName(s, now);
        if (p.month !== null && hintMonth === null) hintMonth = p.month;
        if (p.explicitYear && !explicitYear) {
          hintYear = p.year;
          explicitYear = true;
        }
      }
    }
  }

  // 4) Scan explicit full dates (YYYY-MM-DD or DD.MM.YYYY) inside the sheet to infer dominant year/month & fallback
  const yearCounts = new Map<number, number>();
  const ymCounts = new Map<string, number>();
  let earliestExplicitDate: string | null = null;
  for (const row of rows) {
    for (const cell of row) {
      if (typeof cell !== 'string' && !(cell instanceof Date)) continue;
      const s = cell instanceof Date ? formatIso(cell.getFullYear(), cell.getMonth(), cell.getDate()) : cell.trim();
      if (!/^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}/.test(s) && !/^\d{1,2}[./\-]\d{1,2}[./\-]\d{2,4}/.test(s)) continue;
      const iso = parseSmartDate(s, hintYear, hintMonth, false, false, { preferMdySlash });
      if (!iso) continue;
      const y = parseInt(iso.slice(0, 4), 10);
      const ym = iso.slice(0, 7);
      yearCounts.set(y, (yearCounts.get(y) || 0) + 1);
      ymCounts.set(ym, (ymCounts.get(ym) || 0) + 1);
      if (!earliestExplicitDate || iso < earliestExplicitDate) earliestExplicitDate = iso;
    }
  }

  if (!explicitYear && yearCounts.size > 0) {
    let bestY = hintYear;
    let bestC = 0;
    yearCounts.forEach((cnt, y) => {
      if (cnt > bestC) {
        bestC = cnt;
        bestY = y;
      }
    });
    hintYear = bestY;
    explicitYear = true;
  }

  if (hintMonth === null && ymCounts.size === 1) {
    const [onlyYm] = [...ymCounts.keys()];
    hintMonth = parseInt(onlyYm.slice(5, 7), 10) - 1;
  }

  // If the sheet had no explicit year anywhere and its inferred month is strictly after current month, roll back 1 year
  if (!explicitYear && hintMonth !== null && hintYear === now.getFullYear() && hintMonth > now.getMonth()) {
    hintYear -= 1;
  }

  const dateOpts: SmartDateOptions = {
    preferMdySlash,
    maxIsoNoYear: explicitYear ? null : today,
  };

  // Fallback date for rows without any date: prefer earliest explicit date in the sheet, else 1st of inferred month, else today
  let defaultFallbackDate = today;
  if (earliestExplicitDate) {
    defaultFallbackDate = earliestExplicitDate;
  } else if (hintMonth !== null) {
    const candidate = formatIso(hintYear, hintMonth, 1);
    defaultFallbackDate = !explicitYear && candidate > today ? formatIso(hintYear - 1, hintMonth, 1) : candidate;
  }

  return { hintYear, hintMonth, explicitYear, dateOpts, defaultFallbackDate };
}

function parseSingleBandSheet(
  nonEmptyRows: unknown[][],
  hintYear: number,
  hintMonth: number | null,
  fallbackDate: string,
  dateOpts: SmartDateOptions,
  options: SmartImportOptions,
  idPrefix: string
): {
  transactions: Transaction[];
  layout: SmartImportResult['detectedLayout'];
  skippedRows: number;
} {
  // Find header row (if present) within the first 8 rows
  let headerRowIdx = -1;
  for (let i = 0; i < Math.min(8, nonEmptyRows.length); i++) {
    if (isHeaderKeywordRow(nonEmptyRows[i])) {
      headerRowIdx = i;
      break;
    }
  }

  // Scan rows BEFORE headerRowIdx for initial section banner ("Доходы" / "Расходы") or banner date
  let currentSectionType: TxType | null = null;
  let lastValidDate = fallbackDate;
  if (headerRowIdx > 0) {
    for (let i = 0; i < headerRowIdx; i++) {
      for (const cell of nonEmptyRows[i]) {
        const sec = isPureSectionBanner(String(cell ?? ''));
        if (sec) currentSectionType = sec;
        const dt = extractEmbeddedBannerDate(cell, hintYear, hintMonth, dateOpts);
        if (dt) lastValidDate = dt;
      }
    }
  }

  const colMap: ColumnMap =
    headerRowIdx >= 0
      ? mapColumnsFromHeader(nonEmptyRows[headerRowIdx])
      : {
          dateCol: -1,
          amountCol: -1,
          incomeCol: -1,
          expenseCol: -1,
          typeCol: -1,
          categoryCol: -1,
          titleCol: -1,
          currencyCol: -1,
        };

  const explicitDateHeader = colMap.dateCol >= 0;
  const dataRows = headerRowIdx >= 0 ? nonEmptyRows.slice(headerRowIdx + 1) : nonEmptyRows;

  // Heuristic column discovery when header is absent or partial
  const maxCols = dataRows.reduce((m, r) => Math.max(m, r.length), 0);
  if (colMap.dateCol < 0 || (colMap.amountCol < 0 && colMap.incomeCol < 0 && colMap.expenseCol < 0)) {
    const colDateScore = new Array<number>(maxCols).fill(0);
    const colAmtScore = new Array<number>(maxCols).fill(0);
    const colTextScore = new Array<number>(maxCols).fill(0);
    const sample = dataRows.slice(0, 50);

    for (const row of sample) {
      if (isSummaryRow(row)) continue;
      // Ignore pure group-banner rows (e.g. standalone date row "03.11.2026" above items in Col 0)
      // so they do not misclassify the item-title column as a pure date column!
      const nonEmptyIndices: number[] = [];
      for (let c = 0; c < row.length; c++) {
        if (row[c] !== null && row[c] !== undefined && String(row[c]).trim() !== '') {
          nonEmptyIndices.push(c);
        }
      }
      const hasSampleAmt = nonEmptyIndices.some((c) => {
        const cell = row[c];
        // A numeric cell is always an amount here (native Excel dates were already converted to ISO strings)
        if (typeof cell === 'number') return Number.isFinite(cell) && cell !== 0;
        if (parseSmartDate(cell, hintYear, hintMonth, false, false, dateOpts)) return false;
        return parseSmartAmount(cell, options.defaultCurrency, false) !== null;
      });
      if (!hasSampleAmt) continue;
      for (const c of nonEmptyIndices) {
        const cell = row[c];
        if (typeof cell === 'number') {
          if (Number.isFinite(cell) && cell !== 0) colAmtScore[c] += 2;
        } else if (parseSmartDate(cell, hintYear, hintMonth, false, false, dateOpts)) {
          colDateScore[c] += 2;
        } else if (parseSmartAmount(cell, options.defaultCurrency, false)) {
          colAmtScore[c] += 2;
        } else if (String(cell).trim().length >= 2) {
          colTextScore[c] += 1;
        }
      }
    }

    if (colMap.dateCol < 0) {
      let bestC = -1;
      let bestS = 0;
      for (let c = 0; c < maxCols; c++) {
        if (colDateScore[c] > bestS && colDateScore[c] >= colAmtScore[c]) {
          bestS = colDateScore[c];
          bestC = c;
        }
      }
      if (bestS > 0) colMap.dateCol = bestC;
    }

    if (colMap.amountCol < 0 && colMap.incomeCol < 0 && colMap.expenseCol < 0) {
      let bestC = -1;
      let bestS = 0;
      for (let c = 0; c < maxCols; c++) {
        if (c === colMap.dateCol) continue;
        if (colAmtScore[c] > bestS) {
          bestS = colAmtScore[c];
          bestC = c;
        }
      }
      if (bestS > 0) colMap.amountCol = bestC;
    }

    if (colMap.titleCol < 0) {
      let bestC = -1;
      let bestS = 0;
      for (let c = 0; c < maxCols; c++) {
        if (
          c === colMap.dateCol ||
          c === colMap.amountCol ||
          c === colMap.incomeCol ||
          c === colMap.expenseCol ||
          c === colMap.typeCol ||
          c === colMap.currencyCol
        ) {
          continue;
        }
        if (colTextScore[c] > bestS) {
          bestS = colTextScore[c];
          bestC = c;
        }
      }
      if (bestS > 0) colMap.titleCol = bestC;
    }
  }

  const isSplitColumns = colMap.incomeCol >= 0 || colMap.expenseCol >= 0;
  const transactions: Transaction[] = [];
  let skippedRows = 0;

  dataRows.forEach((row, rIdx) => {
    if (!row || row.length === 0) {
      skippedRows += 1;
      return;
    }

    const isKnownAmountCol = (idx: number) =>
      idx === colMap.amountCol || idx === colMap.incomeCol || idx === colMap.expenseCol;

    // Check if this row has any real amount (cells inside known amount columns allow decimal dot like "15.12")
    const rowHasAmount = row.some((cell, idx) => {
      if (idx === colMap.dateCol && explicitDateHeader) return false;
      if (typeof cell === 'number') return Number.isFinite(cell) && cell !== 0;
      if (!isKnownAmountCol(idx) && parseSmartDate(cell, hintYear, hintMonth, false, false, dateOpts)) return false;
      return parseSmartAmount(cell, options.defaultCurrency, isKnownAmountCol(idx)) !== null;
    });

    if (!rowHasAmount) {
      let updatedMeta = false;
      for (const cell of row) {
        const txt = String(cell ?? '').trim();
        if (!txt) continue;
        const sec = isPureSectionBanner(txt);
        if (sec) {
          currentSectionType = sec;
          updatedMeta = true;
        }
        const bannerDate = extractEmbeddedBannerDate(cell, hintYear, hintMonth, dateOpts);
        if (bannerDate) {
          lastValidDate = bannerDate;
          updatedMeta = true;
        }
      }
      if (updatedMeta || isSummaryRow(row)) {
        skippedRows += 1;
        return;
      }
    }

    if (isSummaryRow(row)) {
      skippedRows += 1;
      return;
    }

    // Resolve currency column if present
    let rowCurrency = options.defaultCurrency;
    if (colMap.currencyCol >= 0) {
      const cFromCol = detectCurrencyFromText(String(row[colMap.currencyCol] ?? ''));
      if (cFromCol) rowCurrency = cFromCol;
    }

    // Resolve amount column index for single-amount rows first so date scanning knows which cell is the amount
    let usedAmtCol = colMap.amountCol;
    let amtParsed =
      !isSplitColumns && colMap.amountCol >= 0
        ? parseSmartAmount(row[colMap.amountCol], rowCurrency, true)
        : null;
    if (!isSplitColumns && !amtParsed) {
      for (let c = 0; c < row.length; c++) {
        if (c === colMap.dateCol || c === colMap.typeCol || c === colMap.currencyCol) continue;
        if (typeof row[c] !== 'number' && parseSmartDate(row[c], hintYear, hintMonth, false, false, dateOpts)) continue;
        const cand = parseSmartAmount(row[c], rowCurrency, false);
        if (cand) {
          amtParsed = cand;
          usedAmtCol = c;
          break;
        }
      }
    }

    // Resolve date strictly:
    // 1) If table has a known date column (`colMap.dateCol >= 0`), read THAT column first.
    //    Only scan other cells when `colMap.dateCol < 0` (headerless / ad-hoc tables), NEVER touching amount columns!
    let dateIso: string | null = null;
    if (colMap.dateCol >= 0) {
      dateIso = parseSmartDate(
        row[colMap.dateCol],
        hintYear,
        hintMonth,
        hintMonth !== null && explicitDateHeader,
        explicitDateHeader,
        dateOpts
      );
    } else {
      if (usedAmtCol >= 0) {
        for (let c = usedAmtCol + 1; c < row.length; c++) {
          if (c === colMap.incomeCol || c === colMap.expenseCol || typeof row[c] === 'number') continue;
          const candidate = parseSmartDate(row[c], hintYear, hintMonth, false, false, dateOpts);
          if (candidate) {
            dateIso = candidate;
            break;
          }
        }
      }
      if (!dateIso) {
        for (let c = 0; c < row.length; c++) {
          if (
            c === usedAmtCol ||
            c === colMap.amountCol ||
            c === colMap.incomeCol ||
            c === colMap.expenseCol ||
            typeof row[c] === 'number'
          ) {
            continue;
          }
          const candidate = parseSmartDate(row[c], hintYear, hintMonth, false, false, dateOpts);
          if (candidate) {
            dateIso = candidate;
            break;
          }
        }
      }
    }

    if (dateIso) {
      lastValidDate = dateIso;
    } else {
      dateIso = lastValidDate;
    }

    // Resolve category & title text
    const rawCat = colMap.categoryCol >= 0 ? String(row[colMap.categoryCol] ?? '').trim() : '';
    let rawTitle = colMap.titleCol >= 0 ? String(row[colMap.titleCol] ?? '').trim() : '';
    if (!rawTitle && rawCat) rawTitle = rawCat;
    if (!rawTitle) {
      for (let c = 0; c < row.length; c++) {
        if (
          c === colMap.dateCol ||
          c === usedAmtCol ||
          c === colMap.amountCol ||
          c === colMap.incomeCol ||
          c === colMap.expenseCol ||
          c === colMap.typeCol ||
          c === colMap.currencyCol
        ) {
          continue;
        }
        const txt = String(row[c] ?? '').trim();
        if (
          txt.length >= 2 &&
          !parseSmartDate(txt, hintYear, hintMonth, false, false, dateOpts) &&
          !parseSmartAmount(txt, rowCurrency, false)
        ) {
          rawTitle = txt;
          break;
        }
      }
    }

    // Case 1: Split Income / Expense columns
    if (isSplitColumns) {
      let emitted = false;
      if (colMap.incomeCol >= 0) {
        const incAmt = parseSmartAmount(row[colMap.incomeCol], rowCurrency, true);
        if (incAmt && Math.abs(incAmt.amount) > 0) {
          const absAmt = Math.abs(incAmt.amount);
          const resolved = resolveCategoryAndTypeForImport(rawCat, rawTitle, 'income');
          transactions.push({
            id: `${idPrefix}_inc_${rIdx}`,
            title: rawTitle || resolved.category.replace(/^[^\s]+\s/, ''),
            amount: absAmt,
            currency: incAmt.currency,
            amountUAH: toUAH(absAmt, incAmt.currency, options.rates),
            type: 'income',
            category: resolved.category,
            date: dateIso,
          });
          emitted = true;
        }
      }
      if (colMap.expenseCol >= 0) {
        const expAmt = parseSmartAmount(row[colMap.expenseCol], rowCurrency, true);
        if (expAmt && Math.abs(expAmt.amount) > 0) {
          const absAmt = Math.abs(expAmt.amount);
          const resolved = resolveCategoryAndTypeForImport(rawCat, rawTitle, 'expense');
          transactions.push({
            id: `${idPrefix}_exp_${rIdx}`,
            title: rawTitle || resolved.category.replace(/^[^\s]+\s/, ''),
            amount: absAmt,
            currency: expAmt.currency,
            amountUAH: toUAH(absAmt, expAmt.currency, options.rates),
            type: 'expense',
            category: resolved.category,
            date: dateIso,
          });
          emitted = true;
        }
      }
      if (!emitted) skippedRows += 1;
      return;
    }

    // Case 2: Single Amount column
    if (!amtParsed || Math.abs(amtParsed.amount) === 0) {
      skippedRows += 1;
      return;
    }

    const absAmt = Math.abs(amtParsed.amount);
    const typeColStr = colMap.typeCol >= 0 ? String(row[colMap.typeCol] ?? '') : '';
    let explicitType: TxType | null = inferTypeFromText(typeColStr);
    if (!explicitType) {
      if (amtParsed.explicitSign === '-') explicitType = 'expense';
      else if (amtParsed.explicitSign === '+') explicitType = 'income';
    }
    if (!explicitType && currentSectionType) {
      explicitType = currentSectionType;
    }
    if (!explicitType) {
      const catOrTitleType = inferTypeFromText(`${rawCat} ${rawTitle}`);
      if (catOrTitleType) explicitType = catOrTitleType;
    }

    const resolved = resolveCategoryAndTypeForImport(rawCat, rawTitle, explicitType);
    transactions.push({
      id: `${idPrefix}_r_${rIdx}`,
      title: rawTitle || resolved.category.replace(/^[^\s]+\s/, ''),
      amount: absAmt,
      currency: amtParsed.currency,
      amountUAH: toUAH(absAmt, amtParsed.currency, options.rates),
      type: resolved.type,
      category: resolved.category,
      date: dateIso,
    });
  });

  return {
    transactions,
    layout: transactions.length === 0 ? 'none' : isSplitColumns ? 'split_columns' : 'transactional',
    skippedRows,
  };
}

function parseRowsSheet(
  rows: unknown[][],
  sheetName: string,
  fileName: string,
  options: SmartImportOptions,
  sheetIdx: number
): {
  transactions: Transaction[];
  layout: SmartImportResult['detectedLayout'];
  skippedRows: number;
} {
  const now = options.now || new Date();
  const idPrefix = `tx_xls_${Date.now()}_${sheetIdx}`;

  const nonEmptyRows = rows.filter(
    (r) => Array.isArray(r) && r.some((c) => c !== null && c !== undefined && String(c).trim() !== '')
  );
  if (nonEmptyRows.length === 0) {
    return { transactions: [], layout: 'none', skippedRows: 0 };
  }

  const { hintYear, hintMonth, dateOpts, defaultFallbackDate } = inferSheetDateContext(
    nonEmptyRows,
    sheetName,
    fileName,
    now
  );

  // 1. Check if this sheet is a Matrix/Calendar layout first
  const matrixRes = tryParseMatrixSheet(nonEmptyRows, sheetName, hintYear, hintMonth, dateOpts, options, idPrefix);
  if (matrixRes) {
    return { transactions: matrixRes.transactions, layout: matrixRes.layout, skippedRows: 0 };
  }

  // 2. Check if this sheet has side-by-side table blocks
  const bands = splitSideBySideBands(nonEmptyRows, options.defaultCurrency);
  if (bands) {
    const combinedTx: Transaction[] = [];
    let totalSkipped = 0;
    bands.forEach((band, bIdx) => {
      const slicedRows = nonEmptyRows
        .map((r) => r.slice(band.startCol, band.endCol + 1))
        .filter((r) => r.some((c) => c !== null && c !== undefined && String(c).trim() !== ''));
      const bandCtx = inferSheetDateContext(slicedRows, sheetName, fileName, now);
      const res = parseSingleBandSheet(
        slicedRows,
        bandCtx.hintYear,
        bandCtx.hintMonth,
        bandCtx.defaultFallbackDate,
        bandCtx.dateOpts,
        options,
        `${idPrefix}_b${bIdx}`
      );
      combinedTx.push(...res.transactions);
      totalSkipped += res.skippedRows;
    });
    if (combinedTx.length > 0) {
      return {
        transactions: combinedTx,
        layout: 'split_columns',
        skippedRows: totalSkipped,
      };
    }
  }

  // 3. Single-band parsing (supports dates above groups, dates right of amounts, section banners)
  return parseSingleBandSheet(
    nonEmptyRows,
    hintYear,
    hintMonth,
    defaultFallbackDate,
    dateOpts,
    options,
    idPrefix
  );
}

/**
 * Extracts a 2D array from a SheetJS worksheet while preserving exact Excel date cells
 * (zero timezone shift, zero confusion with numeric amounts like 15.12 or 45000)
 * and propagating vertical merged date cells strictly across their merged span.
 */
function extractWorksheetRows(sheet: XLSX.WorkSheet): unknown[][] {
  const ref = sheet['!ref'];
  if (!ref) return [];
  const range = XLSX.utils.decode_range(ref);
  const rowCount = range.e.r - range.s.r + 1;
  const colCount = range.e.c - range.s.c + 1;
  const grid: unknown[][] = Array.from({ length: rowCount }, () => new Array<unknown>(colCount).fill(''));

  for (let r = range.s.r; r <= range.e.r; r++) {
    for (let c = range.s.c; c <= range.e.c; c++) {
      const addr = XLSX.utils.encode_cell({ r, c });
      const cell = sheet[addr] as XLSX.CellObject | undefined;
      if (!cell || cell.v === undefined || cell.v === null) continue;

      let value: unknown = cell.v;
      if (cell.t === 'd' && cell.v instanceof Date) {
        value = formatIso(cell.v.getFullYear(), cell.v.getMonth(), cell.v.getDate());
      } else if (
        cell.t === 'n' &&
        typeof cell.v === 'number' &&
        Number.isFinite(cell.v) &&
        isExcelDateFormat(cell.z) &&
        cell.v >= 36526 &&
        cell.v <= 73050
      ) {
        const serialDays = Math.floor(cell.v + 1e-7);
        const dt = new Date(Date.UTC(1899, 11, 30) + serialDays * 86400000);
        const y = dt.getUTCFullYear();
        if (y >= 2000 && y <= 2100) {
          value = formatIso(y, dt.getUTCMonth(), dt.getUTCDate());
        }
      }
      grid[r - range.s.r][c - range.s.c] = value;
    }
  }

  // Propagate vertically merged date cells strictly within their merged row range
  const merges = sheet['!merges'];
  if (Array.isArray(merges)) {
    for (const m of merges) {
      if (m.s.c !== m.e.c || m.e.r <= m.s.r) continue;
      const r0 = m.s.r - range.s.r;
      const c0 = m.s.c - range.s.c;
      if (r0 < 0 || r0 >= rowCount || c0 < 0 || c0 >= colCount) continue;
      const topVal = grid[r0][c0];
      if (
        typeof topVal === 'string' &&
        (/^\d{4}-\d{2}-\d{2}$/.test(topVal) ||
          /^\d{1,2}[./\-]\d{1,2}(?:[./\-]\d{2,4})?$/.test(topVal.trim()))
      ) {
        for (let r = m.s.r + 1; r <= m.e.r; r++) {
          const ri = r - range.s.r;
          if (ri >= 0 && ri < rowCount && (grid[ri][c0] === '' || grid[ri][c0] === null || grid[ri][c0] === undefined)) {
            grid[ri][c0] = topVal;
          }
        }
      }
    }
  }

  return grid;
}

/**
 * Parses a raw CSV / TSV / pasted spreadsheet text into NeuroMint transactions.
 */
export function parseSpreadsheetText(text: string, options: SmartImportOptions, fileName = ''): SmartImportResult {
  const clean = String(text || '').replace(/^\uFEFF/, '').trim();
  if (!clean) {
    return { transactions: [], sheetsProcessed: [], detectedLayout: 'none', skippedRows: 0 };
  }

  // Detect delimiter (tab, semicolon, or comma)
  const lines = clean.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const sample = lines.slice(0, 10).join('\n');
  const tabs = (sample.match(/\t/g) || []).length;
  const semis = (sample.match(/;/g) || []).length;
  const commas = (sample.match(/,/g) || []).length;
  const delim = tabs >= semis && tabs >= commas && tabs > 0 ? '\t' : semis >= commas && semis > 0 ? ';' : ',';

  const rows: string[][] = lines.map((line) => {
    const out: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === delim && !inQuotes) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  });

  const res = parseRowsSheet(rows, 'Sheet1', fileName, options, 0);
  return {
    transactions: res.transactions,
    sheetsProcessed: res.transactions.length > 0 ? ['CSV'] : [],
    detectedLayout: res.layout,
    skippedRows: res.skippedRows,
  };
}

/**
 * Parses an Excel (.xlsx, .xls, .ods) or CSV/TSV binary ArrayBuffer / Uint8Array using SheetJS.
 */
export function parseSpreadsheetBuffer(
  buffer: ArrayBuffer | Uint8Array,
  fileName: string,
  options: SmartImportOptions
): SmartImportResult {
  const lowerName = String(fileName || '').toLowerCase();
  if (lowerName.endsWith('.csv') || lowerName.endsWith('.tsv') || lowerName.endsWith('.txt')) {
    const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
    let text = new TextDecoder('utf-8').decode(bytes);
    // Fallback to Windows-1251 if UTF-8 produced replacement characters (common in Russian Excel CSV exports)
    if (text.includes('\uFFFD')) {
      try {
        text = new TextDecoder('windows-1251').decode(bytes);
      } catch {
        // keep utf-8
      }
    }
    return parseSpreadsheetText(text, options, fileName);
  }

  const wb = XLSX.read(buffer, { type: 'array', cellDates: false, cellNF: true });
  const allTx: Transaction[] = [];
  const sheetsProcessed: string[] = [];
  const layouts = new Set<SmartImportResult['detectedLayout']>();
  let totalSkipped = 0;

  wb.SheetNames.forEach((name, idx) => {
    const sheet = wb.Sheets[name];
    if (!sheet) return;
    const rows = extractWorksheetRows(sheet);
    const parsed = parseRowsSheet(rows, name, fileName, options, idx);
    if (parsed.transactions.length > 0) {
      allTx.push(...parsed.transactions);
      sheetsProcessed.push(name);
      layouts.add(parsed.layout);
      totalSkipped += parsed.skippedRows;
    }
  });

  const detectedLayout: SmartImportResult['detectedLayout'] =
    layouts.size === 0 ? 'none' : layouts.size === 1 ? [...layouts][0] : 'mixed';

  return {
    transactions: allTx,
    sheetsProcessed,
    detectedLayout,
    skippedRows: totalSkipped,
  };
}
